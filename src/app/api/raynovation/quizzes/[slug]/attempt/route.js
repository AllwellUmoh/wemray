import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt } from '@/lib/raynovation/quiz';
import { isAllowedOrigin } from '@/lib/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
  const context = await getRaynovationStudentContext();
  if (!context) return json({ error: 'Sign in with your Raynovation applicant account to start the quiz.' }, 401);
  if (context.student.must_change_password) return json({ error: 'Change your temporary password before starting the quiz.' }, 403);

  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''))) return json({ error: 'Quiz not found.' }, 404);

  const client = await pool.connect();
  try {
    await client.query('begin');
    const quizResult = await client.query(
      `select id, slug, title, duration_seconds, status, version,
              opens_at, closes_at,
              (opens_at is null or opens_at <= now()) as opens_now,
              (closes_at is null or closes_at > now()) as before_close
       from raynovation_quizzes where slug = $1 for share`,
      [slug],
    );
    const quiz = quizResult.rows[0];
    if (!quiz || quiz.status === 'draft') {
      await client.query('rollback');
      return json({ error: 'This quiz is not available.' }, 404);
    }

    let attemptResult = await client.query(
      `select id, quiz_id, student_user_id, quiz_version, status,
              started_at, expires_at, submitted_at, score, possible_score
       from raynovation_quiz_attempts
       where quiz_id = $1 and student_user_id = $2
       for update`,
      [quiz.id, context.student.user_id],
    );
    let attempt = attemptResult.rows[0];

    if (!attempt) {
      if (quiz.status !== 'published' || !quiz.opens_now || !quiz.before_close) {
        await client.query('rollback');
        return json({ error: 'This quiz is not accepting new attempts at this time.' }, 409);
      }
      const questionCount = await client.query(
        'select count(*)::int as count from raynovation_quiz_questions where quiz_id = $1',
        [quiz.id],
      );
      if (questionCount.rows[0].count !== 60) {
        await client.query('rollback');
        return json({ error: 'This quiz is not ready to start.' }, 409);
      }

      const inserted = await client.query(
        `insert into raynovation_quiz_attempts
           (id, quiz_id, student_user_id, quiz_version, status, started_at, expires_at, possible_score)
         values ($1, $2, $3, $4, 'in_progress', now(), now() + ($5 * interval '1 second'), 60)
         on conflict (quiz_id, student_user_id) do nothing
         returning id, quiz_id, student_user_id, quiz_version, status,
                   started_at, expires_at, submitted_at, score, possible_score`,
        [randomUUID(), quiz.id, context.student.user_id, quiz.version, quiz.duration_seconds],
      );
      attempt = inserted.rows[0];
      if (!attempt) {
        attemptResult = await client.query(
          `select id, quiz_id, student_user_id, quiz_version, status,
                  started_at, expires_at, submitted_at, score, possible_score
           from raynovation_quiz_attempts
           where quiz_id = $1 and student_user_id = $2
           for update`,
          [quiz.id, context.student.user_id],
        );
        attempt = attemptResult.rows[0];
      }
    }

    if (attempt?.status === 'in_progress' && new Date(attempt.expires_at).getTime() <= Date.now()) {
      attempt = await finalizeRaynovationQuizAttempt(client, attempt.id, context.student.user_id);
    }
    await client.query('commit');
    if (!attempt) return json({ error: 'The quiz attempt could not be loaded.' }, 500);
    return json({ attempt }, 200);
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation quiz attempt start failed', error);
    return json({ error: 'The quiz could not be started. Please try again.' }, 500);
  } finally {
    client.release();
  }
}
