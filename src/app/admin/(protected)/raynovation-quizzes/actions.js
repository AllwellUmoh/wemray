'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { pool } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import { parseRaynovationQuestionFile } from '@/lib/raynovation/quiz-import';
import { parseLagosDateTimeInput } from '@/lib/raynovation/quiz-schedule';

function noticePath(notice) {
  return `/admin/raynovation-quizzes?notice=${encodeURIComponent(notice)}`;
}

async function insertQuestionSet(client, quizId, questions) {
  for (const question of questions) {
    await client.query(
      `insert into raynovation_quiz_questions
         (quiz_id, question_number, subject, question_type, prompt, options, correct_answer, points)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 1)`,
      [quizId, question.number, question.subject, question.type, question.prompt,
        JSON.stringify(question.options), JSON.stringify(question.answer)],
    );
  }
}

export async function saveRaynovationQuiz(formData) {
  const session = await requireAdmin();
  const quizId = String(formData.get('quizId') || '');
  const title = String(formData.get('title') || '').trim();
  const slug = String(formData.get('slug') || '').trim().toLowerCase();
  const description = String(formData.get('description') || '').trim();
  const durationMinutes = Number(formData.get('durationMinutes'));
  const file = formData.get('questionFile');

  if (quizId && !/^\d{1,18}$/.test(quizId)) redirect(noticePath('invalid'));
  if (!title || title.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      description.length > 2000 || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 120) {
    redirect(noticePath('import-invalid'));
  }
  if (!file || typeof file.text !== 'function' || file.size === 0) redirect(noticePath('import-required'));
  if (file.size > 512_000) redirect(noticePath('import-too-large'));

  const imported = parseRaynovationQuestionFile(await file.text());
  if (!imported.valid) redirect(noticePath('import-invalid'));

  const client = await pool.connect();
  try {
    await client.query('begin');
    let quiz;
    let eventType;

    if (quizId) {
      const result = await client.query(
        'select id, status, version from raynovation_quizzes where id = $1 for update',
        [quizId],
      );
      quiz = result.rows[0];
      if (!quiz || quiz.status !== 'draft') {
        await client.query('rollback');
        redirect(noticePath('cannot-edit'));
      }
      const attempts = await client.query(
        'select 1 from raynovation_quiz_attempts where quiz_id = $1 limit 1',
        [quiz.id],
      );
      if (attempts.rows[0]) {
        await client.query('rollback');
        redirect(noticePath('cannot-edit'));
      }
      const duplicate = await client.query(
        'select 1 from raynovation_quizzes where slug = $1 and id <> $2 limit 1',
        [slug, quiz.id],
      );
      if (duplicate.rows[0]) {
        await client.query('rollback');
        redirect(noticePath('slug-taken'));
      }
      const updated = await client.query(
        `update raynovation_quizzes
         set title = $2, slug = $3, description = $4, duration_seconds = $5,
             version = version + 1, updated_at = now()
         where id = $1
         returning id, version`,
        [quiz.id, title, slug, description, durationMinutes * 60],
      );
      quiz = updated.rows[0];
      await client.query('delete from raynovation_quiz_questions where quiz_id = $1', [quiz.id]);
      eventType = 'question_set_replaced';
    } else {
      const created = await client.query(
        `insert into raynovation_quizzes
           (slug, title, description, duration_seconds, status, version, created_by)
         values ($1, $2, $3, $4, 'draft', 1, $5)
         returning id, version`,
        [slug, title, description, durationMinutes * 60, session.user.id],
      );
      quiz = created.rows[0];
      eventType = 'quiz_created';
    }

    await insertQuestionSet(client, quiz.id, imported.questions);
    await client.query(
      `insert into raynovation_quiz_audit_events
         (quiz_id, quiz_version, actor_user_id, event_type, event_data)
       values ($1, $2, $3, $4, $5::jsonb)`,
      [quiz.id, quiz.version, session.user.id, eventType, JSON.stringify({ questionCount: 60, durationMinutes })],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    if (error?.code === '23505') redirect(noticePath('slug-taken'));
    console.error('Raynovation quiz draft save failed', error);
    redirect(noticePath('save-failed'));
  } finally {
    client.release();
  }

  revalidatePath('/admin/raynovation-quizzes');
  revalidatePath('/raynovation/student');
  redirect(noticePath(quizId ? 'updated' : 'created'));
}

export async function publishRaynovationQuiz(formData) {
  const session = await requireAdmin();
  const quizId = String(formData.get('quizId') || '');
  if (!/^\d{1,18}$/.test(quizId)) redirect(noticePath('invalid'));

  const opensAt = parseLagosDateTimeInput(
    `${String(formData.get('opensDate') || '')}T${String(formData.get('opensTime') || '')}`,
  );
  const closesAt = parseLagosDateTimeInput(
    `${String(formData.get('closesDate') || '')}T${String(formData.get('closesTime') || '')}`,
  );
  if (!opensAt || !closesAt || closesAt <= opensAt || closesAt.getTime() <= Date.now()) {
    redirect(noticePath('schedule-invalid'));
  }

  const client = await pool.connect();
  try {
    await client.query('begin');
    const quizResult = await client.query(
      'select id, status, version from raynovation_quizzes where id = $1 for update',
      [quizId],
    );
    const quiz = quizResult.rows[0];
    if (!quiz) {
      await client.query('rollback');
      redirect(noticePath('missing'));
    }
    if (!['draft', 'published', 'closed'].includes(quiz.status)) {
      await client.query('rollback');
      redirect(noticePath('schedule-invalid'));
    }

    if (quiz.status === 'draft') {
      const totals = await client.query(
        `select count(*)::int as total,
          count(*) filter (where subject = 'computer')::int as computer,
          count(*) filter (where subject = 'maths')::int as maths,
          count(*) filter (where subject = 'english')::int as english,
          count(*) filter (where subject = 'problem_solving')::int as problem_solving,
          count(*) filter (where question_type = 'single_choice')::int as single_choice,
          count(*) filter (where question_type = 'true_false')::int as true_false,
          count(*) filter (where question_type = 'multi_select')::int as multi_select,
          count(*) filter (where question_type = 'short_answer')::int as short_answer,
          count(*) filter (where correct_answer is null)::int as missing_answer
         from raynovation_quiz_questions where quiz_id = $1`,
        [quizId],
      );
      const counts = totals.rows[0];
      const valid = counts.total === 60 && counts.missing_answer === 0 &&
        ['computer', 'maths', 'english', 'problem_solving', 'single_choice', 'true_false', 'multi_select', 'short_answer']
          .every((key) => counts[key] === 15);
      if (!valid) {
        await client.query('rollback');
        redirect(noticePath('question-set-invalid'));
      }
    }

    await client.query(
      `update raynovation_quizzes
       set status = 'published', published_at = coalesce(published_at, now()), closed_at = null,
           opens_at = $2, closes_at = $3, updated_at = now()
       where id = $1`,
      [quizId, opensAt.toISOString(), closesAt.toISOString()],
    );
    await client.query(
      `insert into raynovation_quiz_audit_events
         (quiz_id, quiz_version, actor_user_id, event_type, event_data)
       values ($1, $2, $3, $4, $5::jsonb)`,
      [
        quiz.id,
        quiz.version,
        session.user.id,
        quiz.status === 'draft' ? 'quiz_published' : 'quiz_scheduled',
        JSON.stringify({
          opensAt: opensAt.toISOString(),
          closesAt: closesAt.toISOString(),
          timeZone: 'Africa/Lagos',
        }),
      ],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Raynovation quiz schedule update failed', error);
    redirect(noticePath('schedule-failed'));
  } finally {
    client.release();
  }

  revalidatePath('/admin/raynovation-quizzes');
  revalidatePath('/raynovation/student');
  redirect(noticePath(opensAt.getTime() <= Date.now() ? 'schedule-open' : 'scheduled'));
}

export async function closeRaynovationQuiz(formData) {
  const session = await requireAdmin();
  const quizId = String(formData.get('quizId') || '');
  if (!/^\d{1,18}$/.test(quizId)) redirect(noticePath('invalid'));

  try {
    const client = await pool.connect();
    try {
      await client.query('begin');
      const result = await client.query(
        `update raynovation_quizzes
         set status = 'closed', closed_at = now(), updated_at = now()
         where id = $1 and status = 'published'
         returning id, version`,
        [quizId],
      );
      if (!result.rows[0]) {
        await client.query('rollback');
        redirect(noticePath('not-open'));
      }
      await client.query(
        `insert into raynovation_quiz_audit_events
           (quiz_id, quiz_version, actor_user_id, event_type, event_data)
         values ($1, $2, $3, 'quiz_closed', '{}'::jsonb)`,
        [result.rows[0].id, result.rows[0].version, session.user.id],
      );
      await client.query('commit');
    } catch (error) {
      await client.query('rollback').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Raynovation quiz close failed', error);
    redirect(noticePath('close-failed'));
  }

  revalidatePath('/admin/raynovation-quizzes');
  revalidatePath('/raynovation/student');
  redirect(noticePath('closed'));
}
