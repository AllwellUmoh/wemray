import { pool } from '../db.js';
import { pilotReadiness, pilotWeekRange } from './learning-pilot.js';

export async function getCohortPilot(cohortId, db = pool) {
  const result = await db.query(`
    select cohort_id::text, week_number, status, checklist, notes, started_at, ended_at
    from raynovation_cohort_pilots where cohort_id = $1
  `, [cohortId]);
  return result.rows[0] || null;
}

export async function getPilotSnapshot(cohort, week, db = pool) {
  const range = pilotWeekRange(cohort.start_date, week, cohort.duration_weeks);
  if (!range) return null;
  const sessions = await db.query(`
    select id::text, title, status, join_url, facilitator,
      to_char(starts_at at time zone $2, 'YYYY-MM-DD') as session_date,
      to_char(starts_at at time zone $2, 'HH24:MI') as start_time
    from raynovation_calendar_sessions
    where cohort_id = $1 and (starts_at at time zone $2)::date >= $3::date
      and (starts_at at time zone $2)::date < $4::date order by starts_at, id
  `, [cohort.id, cohort.time_zone, range.start, range.end]);
  const tasks = await db.query(`
    select id::text, title, kind, status, resources, submission_mode,
      to_char((case when submission_mode = 'submit' and due_at is not null then due_at else release_at end)
        at time zone $2, 'YYYY-MM-DD') as calendar_date
    from raynovation_learning_tasks where cohort_id = $1
      and (case when submission_mode = 'submit' and due_at is not null then due_at else release_at end
        at time zone $2)::date >= $3::date
      and (case when submission_mode = 'submit' and due_at is not null then due_at else release_at end
        at time zone $2)::date < $4::date order by calendar_date, id
  `, [cohort.id, cohort.time_zone, range.start, range.end]);
  const count = await db.query(`
    select count(*)::int as count from (
      select distinct on (lower(email)) email, track_key, status
      from raynovation_applications where status <> 'deleted'
      order by lower(email), created_at desc, id desc
    ) a where a.track_key = (select track_key from raynovation_cohorts where id = $1)
      and a.status in ('accepted', 'selected')
  `, [cohort.id]);
  const snapshot = { range, sessions: sessions.rows, tasks: tasks.rows, studentCount: count.rows[0].count };
  return { ...snapshot, readiness: pilotReadiness(snapshot) };
}

export async function getFullReleaseMissingLinks(cohortId, db = pool) {
  const result = await db.query(`
    select count(*)::int as count from raynovation_calendar_sessions
    where cohort_id = $1 and status = 'scheduled' and coalesce(trim(join_url), '') = ''
  `, [cohortId]);
  return result.rows[0].count;
}

export async function getFullReleaseDraftCount(cohortId, db = pool) {
  const result = await db.query(`
    select count(*)::int as count from raynovation_learning_tasks where cohort_id = $1 and status = 'draft'
  `, [cohortId]);
  return result.rows[0].count;
}
