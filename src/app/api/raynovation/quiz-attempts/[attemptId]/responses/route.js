import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { isAllowedOrigin } from '@/lib/contact';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt, validateRaynovationQuizAnswer } from '@/lib/raynovation/quiz';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request, { params }) {
  if (!isAllowedOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
  const context = await getRaynovationStudentContext();
  if (!context) return json({ error: 'Sign in with your Raynovation applicant account.' }, 401);
  if (context.student.must_change_password) return json({ error: 'Change your temporary password before taking the quiz.' }, 403);

  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(String(attemptId || ''))) return json({ error: 'Attempt not found.' }, 404);
  if (Number(request.headers.get('content-length') || 0) > 128_000) return json({ error: 'Answer payload is too large.' }, 413);
  let input;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > 128_000) return json({ error: 'Answer payload is too large.' }, 413);
    input = JSON.parse(body);
  }
  catch { return json({ error: 'Invalid answer payload.' }, 400); }

  const entries = Array.isArray(input?.answers) ? input.answers : [input];
  if (!entries.length || entries.length > 60) return json({ error: 'Submit between 1 and 60 answers.' }, 422);
  const normalizedEntries = [];
  const questionIds = new Set();
  for (const entry of entries) {
    const rawQuestionId = String(entry?.questionId || '');
    if (!/^\d{1,18}$/.test(rawQuestionId) || !Object.hasOwn(entry || {}, 'answer')) {
      return json({ error: 'Choose a valid answer for each question.' }, 422);
    }
    const questionId = BigInt(rawQuestionId).toString();
    if (questionIds.has(questionId)) return json({ error: 'Choose a valid answer for each question.' }, 422);
    questionIds.add(questionId);
    normalizedEntries.push({ questionId, answer: entry.answer });
  }

  const client = await pool.connect();
  try {
    await client.query('begin');
    const attemptResult = await client.query(
      `select id, quiz_id, student_user_id, status, expires_at
       from raynovation_quiz_attempts
       where id = $1 and student_user_id = $2
       for update`,
      [attemptId, context.student.user_id],
    );
    const attempt = attemptResult.rows[0];
    if (!attempt) {
      await client.query('rollback');
      return json({ error: 'Attempt not found.' }, 404);
    }
    if (attempt.status !== 'in_progress') {
      await client.query('rollback');
      return json({ error: 'This attempt is already closed.' }, 409);
    }
    if (new Date(attempt.expires_at).getTime() <= Date.now()) {
      await finalizeRaynovationQuizAttempt(client, attempt.id, context.student.user_id);
      await client.query('commit');
      await applyRaynovationQuizOutcome({ attemptId: attempt.id }).catch((error) => {
        console.error('Raynovation quiz outcome could not be applied', error);
      });
      return json({ error: 'Time is up. Your saved answers have been submitted.' }, 410);
    }

    const questionResult = await client.query(
      `select q.id, q.quiz_id, q.question_type, q.options
       from raynovation_quiz_questions q
       join raynovation_quiz_attempt_questions aq
         on aq.question_id = q.id and aq.quiz_id = q.quiz_id
       where aq.attempt_id = $1 and q.quiz_id = $2 and q.id = any($3::bigint[])`,
      [attempt.id, attempt.quiz_id, [...questionIds]],
    );
    if (questionResult.rows.length !== normalizedEntries.length) {
      await client.query('rollback');
      return json({ error: 'Question not found in this quiz.' }, 404);
    }
    const questionsById = new Map(questionResult.rows.map((question) => [String(question.id), question]));
    const validatedAnswers = [];
    for (const entry of normalizedEntries) {
      const question = questionsById.get(entry.questionId);
      const validated = validateRaynovationQuizAnswer(question, entry.answer);
      if (!validated.valid) {
        await client.query('rollback');
        return json({ error: 'An answer does not match its question format.' }, 422);
      }
      validatedAnswers.push({ questionId: question.id, answer: validated.value });
    }
    await client.query(
      `insert into raynovation_quiz_responses
         (attempt_id, quiz_id, question_id, answer, answered_at)
       select $1, $2, (answer_entry->>'questionId')::bigint, answer_entry->'answer', now()
       from jsonb_array_elements($3::jsonb) as answers(answer_entry)
       on conflict (attempt_id, question_id) do update
       set answer = excluded.answer, is_correct = null, points_awarded = 0, answered_at = now()`,
      [attempt.id, attempt.quiz_id, JSON.stringify(validatedAnswers)],
    );
    await client.query('commit');
    return json({
      saved: true,
      questionIds: [...questionIds],
      ...(normalizedEntries.length === 1 ? { questionId: normalizedEntries[0].questionId } : {}),
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation quiz response save failed', error);
    return json({ error: 'Your answer could not be saved. Please retry before continuing.' }, 500);
  } finally {
    client.release();
  }
}
