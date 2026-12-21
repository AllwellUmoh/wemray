import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt } from '@/lib/raynovation/quiz';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';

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
      `select q.id, q.question_number, q.subject, q.question_type, q.prompt, q.options, q.points,
              aq.position
       from raynovation_quiz_attempt_questions aq
       join raynovation_quiz_questions q on q.id = aq.question_id and q.quiz_id = aq.quiz_id
       where aq.attempt_id = $1 and aq.quiz_id = $2
       order by aq.position`,
      [attempt.id, attempt.quiz_id],
    ),
    pool.query(
      `select r.question_id, r.answer
       from raynovation_quiz_responses r
       join raynovation_quiz_attempt_questions aq
         on aq.attempt_id = r.attempt_id and aq.question_id = r.question_id
       where r.attempt_id = $1 order by aq.position`,
      [attempt.id],
    ),
  ]);
  if (attempt.status === 'submitted' || attempt.status === 'expired') {
    await applyRaynovationQuizOutcome({ attemptId: attempt.id }).catch((error) => {
      console.error('Raynovation quiz outcome could not be applied', error);
    });
  }
  return json({
    attempt,
    questions: questionsResult.rows,
    responses: responsesResult.rows,
  });
}
