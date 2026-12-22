import test from 'node:test';
import assert from 'node:assert/strict';
import { PILOT_CHECKS, PILOT_TASK_WINDOW_SQL, pilotChecklistComplete, pilotReadiness, pilotWeekRange } from '../src/lib/raynovation/learning-pilot.js';
import { addCalendarDays } from '../src/lib/raynovation/learning-calendar.js';
import { calendarStart } from '../src/lib/raynovation/calendar-time-db.js';
import { updateCalendarSession } from '../src/lib/raynovation/calendar-session-db.js';
import { recordLearningCompletion, reviewLearningWork, submitLearningWork } from '../src/lib/raynovation/learning-workflow.js';
import { cancelCohortPilot, reviewCohortPilot, startCohortPilot } from '../src/lib/raynovation/learning-pilot-workflow.js';

test('pilot weeks and checklist respect cohort boundaries', () => {
  assert.deepEqual(pilotWeekRange('2027-02-01', 2, 6), { start: '2027-02-08', end: '2027-02-15' });
  assert.equal(pilotWeekRange('2027-02-01', 7, 6), null);
  assert.equal(pilotWeekRange('2027-02-30', 1, 6), null);
  assert.equal(pilotWeekRange('2027-02-01', 1, undefined), null);
  assert.equal(pilotChecklistComplete({ desktop: true }), false);
  assert.equal(pilotChecklistComplete(Object.fromEntries(PILOT_CHECKS.map(([key]) => [key, true]))), true);
});

test('pilot readiness identifies missing links and unpublished work', () => {
  const incomplete = pilotReadiness({
    studentCount: 0, sessions: [{ status: 'scheduled', join_url: '' }],
    tasks: [{ kind: 'video', status: 'published', resources: [] }, { kind: 'project', status: 'draft', submission_mode: 'submit' }],
  });
  assert.equal(incomplete.ready, false);
  assert.equal(incomplete.required.filter((item) => !item.ok).length, 3);
  assert.ok(incomplete.warnings.some((warning) => warning.includes('Draft')));
});

// Opt in with a configured PostgreSQL connection. All fixtures are session-local
// temporary tables inside a transaction that is always rolled back.
test('pilot calendar and submission-to-feedback journey with temporary fixtures', {
  skip: process.env.RAYNOVATION_PILOT_DB_TEST !== '1',
}, async () => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the pilot database test.');
  const { pool } = await import('../src/lib/db.js');
  const { getPilotSnapshot, getFullReleaseMissingLinks } = await import('../src/lib/raynovation/learning-pilot-data.js');
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local search_path = pg_temp, pg_catalog');
    await client.query(`
      create temporary table raynovation_cohorts (
        id bigint primary key, start_date date, duration_weeks integer, time_zone text, status text, track_key text,
        updated_at timestamptz default now()
      ) on commit drop;
      create temporary table raynovation_cohort_memberships (
        cohort_id bigint, student_user_id text, ended_at timestamptz
      ) on commit drop;
      create temporary table raynovation_applications (
        id bigint, email text, track_key text, status text, created_at timestamptz default now()
      ) on commit drop;
      create temporary table raynovation_cohort_pilots (
        cohort_id bigint primary key, week_number integer, status text, checklist jsonb default '{}', notes text default '',
        started_at timestamptz default now(), ended_at timestamptz, updated_at timestamptz default now()
      ) on commit drop;
      create temporary table raynovation_calendar_sessions (
        id bigint primary key, cohort_id bigint, title text, description text default '', facilitator text default '',
        starts_at timestamptz, previous_starts_at timestamptz, rescheduled_at timestamptz, duration_minutes integer default 120,
        join_url text, status text, edited boolean default false, updated_at timestamptz default now()
      ) on commit drop;
      create temporary table raynovation_learning_tasks (
        id bigint primary key, cohort_id bigint, kind text, title text, instructions text, resources jsonb,
        submission_mode text, graded boolean, rubric jsonb, release_at timestamptz, due_at timestamptz, status text
      ) on commit drop;
      create temporary table raynovation_learning_completions (
        task_id bigint, student_user_id text, reflection text, primary key (task_id, student_user_id)
      ) on commit drop;
      create temporary table raynovation_learning_submissions (
        id bigserial primary key, task_id bigint, student_user_id text, version integer, response_text text,
        response_url text, task_snapshot jsonb, revised_due_at timestamptz, review_state text default 'submitted',
        feedback text default '', score numeric(5,2), criterion_scores jsonb default '[]', reviewed_at timestamptz,
        unique (task_id, student_user_id, version)
      ) on commit drop;
      insert into raynovation_cohorts (id, start_date, duration_weeks, time_zone, status, track_key) values
        (1, date_trunc('week', now() at time zone 'UTC')::date, 2, 'UTC', 'published', 'digital-marketing');
      insert into raynovation_cohort_memberships values (1, 'pilot-student', null);
      insert into raynovation_cohort_pilots (cohort_id, week_number, status) values (1, 1, 'active');
      insert into raynovation_calendar_sessions (id, cohort_id, title, starts_at, join_url, status)
        select 1, 1, 'Pilot class', (start_date + time '10:00') at time zone 'UTC', 'https://example.com/class', 'scheduled'
        from raynovation_cohorts where id = 1;
      insert into raynovation_learning_tasks
        (id, cohort_id, kind, title, instructions, resources, submission_mode, graded, rubric, release_at, due_at, status)
        select v.id, 1, v.kind, v.title, 'Pilot instructions', v.resources::jsonb, v.mode, v.graded,
          '[{"label":"Audience","weight":60},{"label":"Plan","weight":40}]'::jsonb,
          (c.start_date + v.day_offset + time '00:00') at time zone 'UTC',
          case when v.mode = 'submit' then (c.start_date + v.day_offset + 6 + time '18:00') at time zone 'UTC' end, v.status
        from raynovation_cohorts c cross join (values
          (1, 'video', 'Video', '[{"label":"Video","url":"https://youtu.be/example"}]', 'complete', false, 0, 'published'),
          (2, 'project', 'Project', '[]', 'submit', true, 0, 'published'),
          (3, 'project', 'Week two', '[]', 'submit', true, 7, 'published'),
          (4, 'practice', 'Draft', '[]', 'complete', false, 0, 'draft')
        ) as v(id, kind, title, resources, mode, graded, day_offset, status) where c.id = 1;
    `);
    const start = (await client.query("select to_char(start_date, 'YYYY-MM-DD') as day from raynovation_cohorts where id = 1")).rows[0].day;
    const cohort = { id: '1', start_date: start, duration_weeks: 2, time_zone: 'UTC' };
    const student = { user_id: 'pilot-student', track_key: 'digital-marketing', status: 'accepted' };
    assert.equal((await getPilotSnapshot(cohort, 1, client)).readiness.ready, true);
    assert.equal(await getFullReleaseMissingLinks('1', client), 0);
    const visible = await client.query(`
      select t.id::text from raynovation_learning_tasks t join raynovation_cohorts c on c.id = t.cohort_id
      left join raynovation_cohort_pilots pilot on pilot.cohort_id = c.id and pilot.status = 'active'
      where t.status = 'published' and ${PILOT_TASK_WINDOW_SQL} order by t.id
    `);
    assert.deepEqual(visible.rows.map((row) => row.id), ['1', '2']);
    await assert.rejects(recordLearningCompletion(client, student, { taskId: '1', completed: true, reflection: 'x'.repeat(2001) }), /reflection/);
    await recordLearningCompletion(client, student, { taskId: '1', completed: true, reflection: 'Use a clear objective.' });
    await assert.rejects(submitLearningWork(client, student, { taskId: '3', text: 'Later', rawUrl: '' }), /not open/);
    await assert.rejects(recordLearningCompletion(client, student, { taskId: '4', completed: true }), /not open/);
    await submitLearningWork(client, student, { taskId: '2', text: 'First draft', rawUrl: '' });
    const first = (await client.query('select id::text from raynovation_learning_submissions where version = 1')).rows[0].id;
    await assert.rejects(submitLearningWork(client, student, { taskId: '2', text: 'Duplicate', rawUrl: '' }), /already submitted/);
    await reviewLearningWork(client, {
      taskId: '2', submissionId: first, state: 'returned', feedback: 'Please add the audience.',
      revised: { date: addCalendarDays(start, 8), time: '12:00' },
    });
    await submitLearningWork(client, student, { taskId: '2', text: 'Revised draft', rawUrl: 'https://example.com/work' });
    const second = (await client.query('select id::text from raynovation_learning_submissions where version = 2')).rows[0].id;
    await assert.rejects(reviewLearningWork(client, {
      taskId: '2', submissionId: first, state: 'reviewed', feedback: 'Old version', rawCriterionScores: '[90,75]',
    }), /latest submission/);
    await reviewLearningWork(client, {
      taskId: '2', submissionId: second, state: 'reviewed', feedback: 'Good revision.', rawCriterionScores: '[90,75]',
    });
    const versions = (await client.query(`
      select version, review_state, feedback, score, revised_due_at from raynovation_learning_submissions order by version
    `)).rows;
    assert.equal(versions.length, 2);
    assert.equal(versions[0].review_state, 'returned');
    assert.equal(versions[1].review_state, 'reviewed');
    assert.equal(Number(versions[1].score), 84);
    assert.equal(versions[1].feedback, 'Good revision.');
    assert.ok(versions[1].revised_due_at);
    const oldTime = (await client.query('select starts_at from raynovation_calendar_sessions where id = 1')).rows[0].starts_at;
    const newTime = new Date(oldTime.getTime() + 3600000);
    await updateCalendarSession(client, {
      id: '1', cohortId: '1', title: 'Moved class', description: '', facilitator: '',
      startsAt: newTime, minutes: 120, link: '', status: 'scheduled',
    });
    const moved = (await client.query('select previous_starts_at, starts_at from raynovation_calendar_sessions where id = 1')).rows[0];
    assert.equal(moved.previous_starts_at.getTime(), oldTime.getTime());
    assert.equal(moved.starts_at.getTime(), newTime.getTime());
    assert.equal(await getFullReleaseMissingLinks('1', client), 1);
    await updateCalendarSession(client, {
      id: '1', cohortId: '1', title: 'Moved class', description: '', facilitator: '',
      startsAt: newTime, minutes: 120, link: '', status: 'cancelled',
    });
    assert.equal(await getFullReleaseMissingLinks('1', client), 0);
    await assert.rejects(calendarStart(client, '2027-03-14', '02:30', 'America/New_York'), /does not exist/);

    await client.query("delete from raynovation_cohort_pilots; update raynovation_cohorts set status = 'draft'; update raynovation_calendar_sessions set status = 'scheduled'");
    await assert.rejects(startCohortPilot(client, { id: '1', week: 1, confirmed: true }), /readiness/);
    await client.query("update raynovation_calendar_sessions set join_url = 'https://example.com/class'");
    await startCohortPilot(client, { id: '1', week: 1, confirmed: true });
    await cancelCohortPilot(client, { id: '1', confirmed: true });
    assert.equal((await client.query('select status from raynovation_cohorts where id = 1')).rows[0].status, 'draft');
    assert.equal((await client.query('select count(*)::int as count from raynovation_learning_submissions')).rows[0].count, 2);
    await startCohortPilot(client, { id: '1', week: 1, confirmed: true });
    await assert.rejects(reviewCohortPilot(client, {
      id: '1', checklist: {}, notes: '', release: true, confirmed: true,
    }), /checklist/);
    const checklist = Object.fromEntries(PILOT_CHECKS.map(([key]) => [key, true]));
    await reviewCohortPilot(client, { id: '1', checklist, notes: 'Pilot checks passed.', release: false, confirmed: false });
    await client.query("update raynovation_calendar_sessions set join_url = ''");
    await assert.rejects(reviewCohortPilot(client, {
      id: '1', checklist, notes: '', release: true, confirmed: true,
    }), /meeting links/);
    await client.query("update raynovation_calendar_sessions set join_url = 'https://example.com/class'");
    await reviewCohortPilot(client, { id: '1', checklist, notes: 'Pilot checks passed.', release: true, confirmed: true });
    const pilot = (await client.query('select status, notes from raynovation_cohort_pilots where cohort_id = 1')).rows[0];
    assert.equal(pilot.status, 'completed');
    assert.equal(pilot.notes, 'Pilot checks passed.');
  } finally {
    try { await client.query('rollback'); } finally { client.release(); await pool.end(); }
  }
});
