import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { trackActivities, trackClasses } from '../src/lib/raynovation/track-curriculum.js';
import { certificateReadiness, gradeLearningQuiz, isWeekday, parseLearningQuiz } from '../src/lib/raynovation/track-calendar.js';
import { insertTrackActivities, seedTrackCalendarsInTransaction } from '../src/lib/raynovation/track-calendar-seed.js';
import { recordLearningCompletion, submitLearningQuiz } from '../src/lib/raynovation/learning-workflow.js';
import { getCohortProgressRoster, getLearningProgress, getLiveClasses, issueLearningCertificate, joinLearningClass, listUnmatchedTrackApplications } from '../src/lib/raynovation/learning-progress.js';

const tracks = ['web-design-development', 'graphics-product-design', 'ai-essential', 'digital-marketing'];

test('each track has a distinct six-week weekday schedule and quizzes', () => {
  const classTitles = new Set();
  for (const track of tracks) {
    const classes = trackClasses(track, '2027-02-01', 6);
    const tasks = trackActivities(track, '2027-02-01');
    assert.equal(classes.length, 12);
    assert.equal(tasks.length, 18);
    assert.ok(classes.every((item) => [1, 4].includes(new Date(item.date + 'T00:00:00Z').getUTCDay())));
    assert.ok(tasks.every((item) => isWeekday(item.date)));
    assert.equal(tasks.filter((item) => item.kind === 'quiz').length, 6);
    for (const quiz of tasks.filter((item) => item.kind === 'quiz')) {
      assert.equal(quiz.questions.length, 2);
      assert.deepEqual(parseLearningQuiz(JSON.stringify(quiz.questions)), quiz.questions);
    }
    classTitles.add(classes[0].title);
  }
  assert.equal(classTitles.size, 4);
  assert.equal(isWeekday('2027-02-06'), false);
  assert.equal(isWeekday('2027-02-07'), false);
  assert.equal(isWeekday('2027-02-30'), false);
  assert.equal(trackActivities('unknown', '2027-02-01').length, 0);
});

test('quiz grading and certificate thresholds use exact counts', () => {
  const questions = [{ question: 'Choose', options: ['A', 'B'], correct: 1 }];
  assert.equal(gradeLearningQuiz(questions, [1]).score, 100);
  assert.equal(gradeLearningQuiz(questions, [0]).score, 0);
  assert.equal(gradeLearningQuiz(questions, []), null);
  assert.equal(parseLearningQuiz('[{"question":"Q","options":["A","A"],"correct":0}]'), null);
  assert.equal(certificateReadiness({ classCount: 10, attendedCount: 9, taskCount: 2, completedCount: 2, ended: true }).eligible, true);
  assert.equal(certificateReadiness({ classCount: 12, attendedCount: 10, taskCount: 2, completedCount: 2, ended: true }).eligible, false);
  assert.equal(certificateReadiness({ classCount: 10, attendedCount: 10, taskCount: 2, completedCount: 1, ended: true }).eligible, false);
  assert.equal(certificateReadiness({ classCount: 0, attendedCount: 0, taskCount: 0, completedCount: 0, ended: true }).eligible, false);
  assert.equal(certificateReadiness({ classCount: 10, attendedCount: 10, taskCount: 2, completedCount: 2, ended: false }).eligible, false);
});

test('track seeding, joining, quiz and certificate journey with temporary tables', {
  skip: process.env.RAYNOVATION_TRACK_DB_TEST !== '1',
}, async () => {
  const { pool } = await import('../src/lib/db.js');
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local search_path = pg_temp, pg_catalog');
    await client.query(`
      create temporary table raynovation_tracks (key text primary key, label text, sort_order int, is_active boolean);
      create temporary table raynovation_cohorts (
        id bigserial primary key, track_key text, name text, start_date date, duration_weeks int, time_zone text,
        monday_time time, thursday_time time, duration_minutes int, status text default 'draft'
      );
      create temporary table raynovation_calendar_sessions (
        id bigserial primary key, cohort_id bigint, title text, starts_at timestamptz, duration_minutes int,
        generated boolean default false, join_url text default '', status text default 'scheduled'
      );
      create temporary table raynovation_learning_tasks (
        id bigserial primary key, cohort_id bigint, template_key text, kind text constraint raynovation_learning_tasks_kind_check
          check (kind in ('video','practice','project')), title text, instructions text,
        submission_mode text, release_at timestamptz, due_at timestamptz, status text, graded boolean, rubric jsonb,
        updated_at timestamptz default now(), unique (cohort_id, template_key)
      );
      create temporary table raynovation_students (user_id text primary key, email text);
      create temporary table "user" (id text primary key, name text);
      create temporary table raynovation_applications (
        id bigint, email text, first_name text default 'Test', last_name text default 'Student',
        track_key text, track_label text default 'Track', status text, created_at timestamptz default now()
      );
      create temporary table raynovation_cohort_pilots (cohort_id bigint, status text, week_number int);
      create temporary table raynovation_learning_completions (
        task_id bigint, student_user_id text, reflection text default '', completed_at timestamptz default now(),
        primary key (task_id, student_user_id)
      );
      create temporary table raynovation_learning_submissions (
        task_id bigint, student_user_id text, version int, review_state text
      );
    `);
    const migration = await readFile(new URL('../db/raynovation-track-learning.sql', import.meta.url), 'utf8');
    await client.query(migration.replace(/^begin;|^commit;/gm, ''));
    await client.query(`
      insert into raynovation_tracks values
        ('web-design-development','Web',1,true), ('graphics-product-design','Graphics',2,true),
        ('ai-essential','AI',3,true), ('digital-marketing','Digital Marketing',4,true);
      insert into raynovation_cohorts
        (track_key,name,start_date,duration_weeks,time_zone,monday_time,thursday_time,duration_minutes,status)
        values ('digital-marketing','Digital Marketing',date_trunc('week', now() at time zone 'UTC')::date + 7,
          6,'UTC','10:00','15:00',120,'published');
      insert into raynovation_students values ('student-1','student@example.com'), ('student-2','other@example.com');
      insert into "user" values ('student-1','Test Student'), ('student-2','Other Student');
      insert into raynovation_applications (id,email,track_key,status) values
        (1,'student@example.com','web-design-development','accepted'), (2,'other@example.com','ai-essential','accepted');
      insert into raynovation_learning_tasks
        (cohort_id,template_key,kind,title,instructions,submission_mode,release_at,due_at,status)
        select id,'week-1-saturday','video','Old video','Notes','complete',
          ((start_date + 5) + time '09:00') at time zone 'UTC', null,'draft' from raynovation_cohorts;
    `);
    const seeded = await seedTrackCalendarsInTransaction(client);
    assert.equal(seeded.created, 3);
    assert.equal(seeded.activities, 60);
    assert.equal((await seedTrackCalendarsInTransaction(client)).created, 0);
    const moved = (await client.query("select extract(isodow from release_at)::int as day from raynovation_learning_tasks where template_key = 'week-1-saturday'")).rows[0];
    assert.equal(moved.day, 5);
    const digital = (await client.query(`select id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date,
      duration_weeks, time_zone from raynovation_cohorts where track_key = 'digital-marketing'`)).rows[0];
    assert.equal(await insertTrackActivities(client, digital, 'draft'), 29);
    assert.equal(await insertTrackActivities(client, digital, 'draft'), 0);
    const web = (await client.query("select id::text from raynovation_cohorts where track_key = 'web-design-development'")).rows[0].id;
    const ai = (await client.query("select id::text from raynovation_cohorts where track_key = 'ai-essential'")).rows[0].id;
    const student = { user_id: 'student-1', track_key: 'web-design-development', status: 'accepted' };
    const otherTask = (await client.query("select id::text from raynovation_learning_tasks where cohort_id = $1 limit 1", [ai])).rows[0].id;
    await assert.rejects(recordLearningCompletion(client, student, { taskId: otherTask, completed: true }), /not open/);
    await client.query(`insert into raynovation_calendar_sessions (cohort_id,title,starts_at,duration_minutes,join_url)
      values ($1,'Live class',now() - interval '1 minute',120,'https://example.com/class')`, [web]);
    const live = (await getLiveClasses(client, student))[0];
    assert.ok(live);
    await assert.rejects(joinLearningClass(client, { ...student, track_key: 'ai-essential' }, live.id), /not currently live/);
    assert.equal(await joinLearningClass(client, student, live.id), 'https://example.com/class');
    await joinLearningClass(client, student, live.id);
    assert.equal((await getLiveClasses(client, student)).length, 0);
    const quiz = (await client.query("select id::text, quiz_questions from raynovation_learning_tasks where cohort_id = $1 and kind = 'quiz' limit 1", [web])).rows[0];
    await client.query('update raynovation_learning_tasks set release_at = now() - interval \'1 minute\' where id = $1', [quiz.id]);
    await assert.rejects(recordLearningCompletion(client, student, { taskId: quiz.id, completed: true }), /Submit the quiz/);
    await submitLearningQuiz(client, student, { taskId: quiz.id, answers: quiz.quiz_questions.map((q) => q.correct) });
    await assert.rejects(submitLearningQuiz(client, student, { taskId: quiz.id, answers: quiz.quiz_questions.map((q) => q.correct) }), /already submitted/);
    await assert.rejects(issueLearningCertificate(client, { cohortId: web, studentId: student.user_id, issuedBy: 'admin', reference: 'RAY-TEST' }), /90%/);
    await client.query("update raynovation_cohorts set start_date = (now() at time zone 'UTC')::date - 70 where id = $1", [web]);
    await client.query("update raynovation_calendar_sessions set starts_at = now() - interval '1 day' where cohort_id = $1", [web]);
    await client.query("update raynovation_learning_tasks set release_at = now() - interval '1 day' where cohort_id = $1", [web]);
    await client.query(`insert into raynovation_class_attendance (session_id,student_user_id)
      select id,'student-1' from raynovation_calendar_sessions where cohort_id = $1
      order by id limit 12 on conflict do nothing`, [web]);
    await assert.rejects(issueLearningCertificate(client, { cohortId: web, studentId: student.user_id, issuedBy: 'admin', reference: 'RAY-TEST' }), /90%/);
    await client.query(`insert into raynovation_learning_completions (task_id,student_user_id)
      select id, 'student-1' from raynovation_learning_tasks where cohort_id = $1 on conflict do nothing`, [web]);
    await client.query(`delete from raynovation_class_attendance where session_id in (
      select id from raynovation_calendar_sessions where cohort_id = $1 order by id limit 2
    ) and student_user_id = 'student-1'`, [web]);
    await assert.rejects(issueLearningCertificate(client, { cohortId: web, studentId: student.user_id, issuedBy: 'admin', reference: 'RAY-TEST' }), /90%/);
    await client.query(`insert into raynovation_class_attendance (session_id,student_user_id)
      select id,'student-1' from raynovation_calendar_sessions where cohort_id = $1
      order by id limit 12 on conflict do nothing`, [web]);
    const progress = await getLearningProgress(client, web, student.user_id);
    assert.equal(progress.eligible, true);
    assert.equal((await getCohortProgressRoster(client, web)).students[0].eligible, true);
    assert.equal((await listUnmatchedTrackApplications(client)).length, 0);
    assert.equal(await issueLearningCertificate(client, { cohortId: web, studentId: student.user_id, issuedBy: 'admin', reference: 'RAY-TEST' }), 'RAY-TEST');
    await assert.rejects(issueLearningCertificate(client, { cohortId: web, studentId: student.user_id, issuedBy: 'admin', reference: 'RAY-OTHER' }), /already/);
    const practice = (await client.query("select id::text from raynovation_learning_tasks where cohort_id = $1 and kind = 'practice' limit 1", [web])).rows[0];
    await assert.rejects(recordLearningCompletion(client, student, { taskId: practice.id, completed: false }), /certificate/);
  } finally {
    try { await client.query('rollback'); } finally { client.release(); await pool.end(); }
  }
});
