import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt } from '@/lib/raynovation/quiz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(_request, { params }) {
  const context = await getRaynovationStudentContext();
  if (!context) return json({ error: 'Sign in with your Raynovation applicant account.' }, 401);
  if (context.student.must_change_password) return json({ error: 'Change your temporary password before taking the quiz.' }, 403);
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(String(attemptId || ''))) return json({ error: 'Attempt not found.' }, 404);

  const client = await pool.connect();
  let attempt;
  try {
    await client.query('begin');
    const attemptResult = await client.query(
      `select a.id, a.quiz_id, a.student_user_id, a.quiz_version, a.status,
              a.started_at, a.expires_at, a.submitted_at, a.score, a.possible_score,
              q.slug, q.title, q.description, q.duration_seconds
       from raynovation_quiz_attempts a
       join raynovation_quizzes q on q.id = a.quiz_id
       where a.id = $1 and a.student_user_id = $2
       for update of a`,
      [attemptId, context.student.user_id],
    );
    attempt = attemptResult.rows[0];
    if (!attempt) {
      await client.query('rollback');
      return json({ error: 'Attempt not found.' }, 404);
    }
    if (attempt.status === 'in_progress' && new Date(attempt.expires_at).getTime() <= Date.now()) {
      attempt = await finalizeRaynovationQuizAttempt(client, attempt.id, context.student.user_id);
      const refreshed = await client.query(
        `select a.id, a.quiz_id, a.student_user_id, a.quiz_version, a.status,
                a.started_at, a.expires_at, a.submitted_at, a.score, a.possible_score,
                q.slug, q.title, q.description, q.duration_seconds
         from raynovation_quiz_attempts a join raynovation_quizzes q on q.id = a.quiz_id
         where a.id = $1 and a.student_user_id = $2`,
        [attemptId, context.student.user_id],
      );
      attempt = refreshed.rows[0];
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation quiz attempt load failed', error);
    return json({ error: 'The quiz attempt could not be loaded.' }, 500);
  } finally {
    client.release();
  }

  const [questionsResult, responsesResult] = await Promise.all([
    pool.query(
      `select id, question_number, subject, question_type, prompt, options, points
       from raynovation_quiz_questions where quiz_id = $1 order by question_number`,
      [attempt.quiz_id],
    ),
    pool.query(
      `select question_id, answer from raynovation_quiz_responses
       where attempt_id = $1 order by question_id`,
      [attempt.id],
    ),
  ]);
  return json({
    attempt,
    questions: questionsResult.rows,
    responses: responsesResult.rows,
  });
}
