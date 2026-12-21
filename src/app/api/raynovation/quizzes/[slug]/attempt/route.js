import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt } from '@/lib/raynovation/quiz';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';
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
      const questionGroups = await client.query(
        `select subject, count(*)::int as count
         from raynovation_quiz_questions where quiz_id = $1
         group by subject`,
        [quiz.id],
      );
      const groupCounts = new Map(questionGroups.rows.map((group) => [group.subject, group.count]));
      if (['computer', 'maths', 'english', 'problem_solving']
        .some((subject) => (groupCounts.get(subject) || 0) < 50)) {
        await client.query('rollback');
        return json({ error: 'This quiz is not ready to start.' }, 409);
      }

      const inserted = await client.query(
        `insert into raynovation_quiz_attempts
           (id, quiz_id, student_user_id, quiz_version, status, started_at, expires_at, possible_score)
         values ($1, $2, $3, $4, 'in_progress', now(), now() + (1200 * interval '1 second'), 30)
         on conflict (quiz_id, student_user_id) do nothing
         returning id, quiz_id, student_user_id, quiz_version, status,
                   started_at, expires_at, submitted_at, score, possible_score`,
        [randomUUID(), quiz.id, context.student.user_id, quiz.version],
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

    if (attempt) {
      let selectedCount = await client.query(
        'select count(*)::int as count from raynovation_quiz_attempt_questions where attempt_id = $1',
        [attempt.id],
      );
      if (selectedCount.rows[0].count === 0) {
        await client.query(
          `with sampled as (
             select id from raynovation_quiz_questions
             where quiz_id = $2
             order by random()
             limit 30
           ), shuffled as (
             select id, row_number() over (order by random())::int as position
             from sampled
           )
           insert into raynovation_quiz_attempt_questions (attempt_id, quiz_id, question_id, position)
           select $1, $2, id, position from shuffled`,
          [attempt.id, quiz.id],
        );
        await client.query(
          `update raynovation_quiz_attempts a
           set possible_score = coalesce((
             select sum(q.points)::int
             from raynovation_quiz_attempt_questions aq
             join raynovation_quiz_questions q on q.id = aq.question_id and q.quiz_id = aq.quiz_id
             where aq.attempt_id = a.id
           ), 0)
           where a.id = $1`,
          [attempt.id],
        );
        selectedCount = await client.query(
          'select count(*)::int as count from raynovation_quiz_attempt_questions where attempt_id = $1',
          [attempt.id],
        );
      }
      if (![30, 60].includes(selectedCount.rows[0].count)) {
        await client.query('rollback');
        return json({ error: 'This quiz is not ready to start. Please contact the Raynovation team.' }, 409);
      }
    }

    if (attempt?.status === 'in_progress' && new Date(attempt.expires_at).getTime() <= Date.now()) {
      attempt = await finalizeRaynovationQuizAttempt(client, attempt.id, context.student.user_id);
    }
    await client.query('commit');
    if (!attempt) return json({ error: 'The quiz attempt could not be loaded.' }, 500);
    if (attempt.status === 'submitted' || attempt.status === 'expired') {
      await applyRaynovationQuizOutcome({ attemptId: attempt.id }).catch((error) => {
        console.error('Raynovation quiz outcome could not be applied', error);
      });
    }
    return json({ attempt }, 200);
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation quiz attempt start failed', error);
    return json({ error: 'The quiz could not be started. Please try again.' }, 500);
  } finally {
    client.release();
  }
}
