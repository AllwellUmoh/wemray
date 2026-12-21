import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nextEnv from '@next/env';
import pg from 'pg';
import { RAYNOVATION_GENERAL_QUIZ } from '../src/data/raynovation-general-quiz.js';

nextEnv.loadEnvConfig(process.cwd());

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to seed the Raynovation quiz.');

function verifySeed() {
  const questions = RAYNOVATION_GENERAL_QUIZ.questions;
  if (questions.length < 200 || questions.length > 2000) {
    throw new Error(`Expected a question bank from 200 to 2,000 questions; found ${questions.length}.`);
  }
  const subjects = ['computer', 'maths', 'english', 'problem_solving'];
  for (const subject of subjects) {
    const count = questions.filter((question) => question.subject === subject).length;
    if (count < 50) throw new Error(`Expected at least 50 ${subject} questions; found ${count}.`);
  }
  const numbers = new Set(questions.map((question) => question.number));
  if (numbers.size !== questions.length || [...numbers].some((number) => !Number.isInteger(number) || number < 1 || number > 2000)) {
    throw new Error('Question numbers must be unique and range from 1 to 2,000.');
  }
  for (const question of questions) {
    if (!String(question.prompt).trim() || question.answer === undefined || question.answer === null) {
      throw new Error(`Question ${question.number} is missing its prompt or answer.`);
    }
    if (question.type === 'single_choice' && (!question.options?.length || !question.options.some(([id]) => id === question.answer))) {
      throw new Error(`Question ${question.number} has an invalid single-choice answer.`);
    }
    if (question.type === 'multi_select' && (!Array.isArray(question.answer) || question.answer.length < 2 ||
        question.answer.some((id) => !question.options?.some(([optionId]) => optionId === id)))) {
      throw new Error(`Question ${question.number} has invalid multi-select answers.`);
    }
    if (question.type === 'short_answer' && (!Array.isArray(question.answer) || question.answer.length === 0)) {
      throw new Error(`Question ${question.number} needs one or more accepted short answers.`);
    }
  }
}

verifySeed();

const sslMode = connectionString.match(/sslmode=([a-z-]+)/i)?.[1]?.toLowerCase();
const pool = new Pool({
  connectionString,
  max: 1,
  connectionTimeoutMillis: 10_000,
  ssl: connectionString && sslMode !== 'disable'
    ? { rejectUnauthorized: sslMode === 'verify-full' || sslMode === 'verify-ca' || process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'true' }
    : false,
});

const client = await pool.connect();
try {
  const migration = await readFile(resolve(process.cwd(), 'db/raynovation-quizzes.sql'), 'utf8');
  await client.query(migration);
  const schedulingMigration = await readFile(resolve(process.cwd(), 'db/raynovation-quiz-scheduling.sql'), 'utf8');
  await client.query(schedulingMigration);
  const questionPoolsMigration = await readFile(resolve(process.cwd(), 'db/raynovation-quiz-question-pools.sql'), 'utf8');
  await client.query(questionPoolsMigration);
  const scholarshipFlowMigration = await readFile(resolve(process.cwd(), 'db/raynovation-scholarship-flow.sql'), 'utf8');
  await client.query(scholarshipFlowMigration);
  await client.query('begin');

  let quizResult = await client.query(
    `insert into raynovation_quizzes (slug, title, description, duration_seconds, status)
     values ($1, $2, $3, $4, 'draft')
     on conflict (slug) do nothing
     returning id, status`,
    [RAYNOVATION_GENERAL_QUIZ.slug, RAYNOVATION_GENERAL_QUIZ.title,
      RAYNOVATION_GENERAL_QUIZ.description, RAYNOVATION_GENERAL_QUIZ.durationSeconds],
  );
  if (!quizResult.rows[0]) {
    quizResult = await client.query(
      `select id, status from raynovation_quizzes where slug = $1 for update`,
      [RAYNOVATION_GENERAL_QUIZ.slug],
    );
  }
  const quiz = quizResult.rows[0];
  if (!quiz) throw new Error('The Raynovation quiz record could not be created or loaded.');

  const existing = await client.query(
    `select count(*)::int as count, min(question_number)::int as first, max(question_number)::int as last
     from raynovation_quiz_questions where quiz_id = $1`,
    [quiz.id],
  );
  const existingCount = existing.rows[0].count;
  if (existingCount !== 0 &&
      !([60, 200].includes(existingCount) && existing.rows[0].first === 1 && existing.rows[0].last === existingCount)) {
    throw new Error(`Quiz has a partial question set (${existingCount}); refusing to overwrite it.`);
  }
  if (existingCount === 0 && quiz.status !== 'draft') {
    throw new Error(`Quiz is ${quiz.status} but has no questions; refusing to change a non-draft quiz.`);
  }

  let inserted = 0;
  if (existingCount === 0) {
    for (const question of RAYNOVATION_GENERAL_QUIZ.questions) {
      await client.query(
        `insert into raynovation_quiz_questions
           (quiz_id, question_number, subject, question_type, prompt, options, correct_answer, points)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 1)`,
        [quiz.id, question.number, question.subject, question.type, question.prompt,
          JSON.stringify(question.options.map(([id, label]) => ({ id, label }))),
          JSON.stringify(question.answer)],
      );
      inserted += 1;
    }
  } else if (existingCount === 60) {
    for (const question of RAYNOVATION_GENERAL_QUIZ.questions.filter((item) => item.number > 60)) {
      await client.query(
        `insert into raynovation_quiz_questions
           (quiz_id, question_number, subject, question_type, prompt, options, correct_answer, points)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 1)`,
        [quiz.id, question.number, question.subject, question.type, question.prompt,
          JSON.stringify(question.options.map(([id, label]) => ({ id, label }))),
          JSON.stringify(question.answer)],
      );
      inserted += 1;
    }
  }

  const bankCount = await client.query(
    'select count(*)::int as count from raynovation_quiz_questions where quiz_id = $1',
    [quiz.id],
  );

  if (existingCount === 60 && inserted > 0) {
    const expanded = await client.query(
      `update raynovation_quizzes
       set description = $2, version = version + 1, updated_at = now()
       where id = $1
       returning version`,
      [quiz.id, RAYNOVATION_GENERAL_QUIZ.description],
    );
    await client.query(
      `insert into raynovation_quiz_audit_events
         (quiz_id, quiz_version, event_type, event_data)
       values ($1, $2, 'quiz_updated', $3::jsonb)`,
      [quiz.id, expanded.rows[0].version, JSON.stringify({ questionCount: bankCount.rows[0].count, source: 'seeded_question_bank_expansion' })],
    );
  }

  await client.query('commit');
  console.log(JSON.stringify({
    migrationApplied: true,
    schedulingMigrationApplied: true,
    questionPoolsMigrationApplied: true,
    quizSlug: RAYNOVATION_GENERAL_QUIZ.slug,
    quizStatus: quiz.status,
    questionCount: bankCount.rows[0].count,
    inserted,
    durationSeconds: RAYNOVATION_GENERAL_QUIZ.durationSeconds,
    attemptsAllowedPerStudent: 1,
  }));
} catch (error) {
  await client.query('rollback').catch(() => {});
  throw error;
} finally {
  client.release();
  await pool.end();
}
