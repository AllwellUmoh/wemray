import { pool, query } from '@/lib/db';
import { CalendarInputError } from './learning-errors.js';
import { studentTrackCalendarSql } from './track-calendar.js';
export { CalendarInputError } from './learning-errors.js';
export { calendarStart } from './calendar-time-db.js';

export async function calendarTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export async function listCalendarCohorts({ trackKeys = null } = {}) {
  const result = await query(`
    select c.id::text, c.slug, c.name, c.track_key, t.label as track_label, c.status,
           to_char(c.start_date, 'YYYY-MM-DD') as start_date, c.duration_weeks, c.time_zone,
           (select count(*)::int from (
             select distinct on (lower(email)) track_key, status from raynovation_applications
             where status <> 'deleted' order by lower(email), created_at desc, id desc
           ) a where a.track_key = c.track_key and a.status in ('accepted', 'selected')) as student_count,
           (select count(*)::int from raynovation_calendar_sessions s
             where s.cohort_id = c.id and s.status = 'scheduled') as session_count
    from raynovation_cohorts c join raynovation_tracks t on t.key = c.track_key
    where ($1::text[] is null or c.track_key = any($1::text[]))
    order by c.start_date desc, c.id desc
  `, [Array.isArray(trackKeys) && trackKeys.length ? trackKeys : null]);
  return result.rows;
}

export async function getCalendarCohort(id) {
  const result = await query(`
    select c.id::text, c.slug, c.name, c.track_key, t.label as track_label, c.status,
           to_char(c.start_date, 'YYYY-MM-DD') as start_date, c.duration_weeks, c.time_zone,
           left(c.monday_time::text, 5) as monday_time,
           left(c.thursday_time::text, 5) as thursday_time, c.duration_minutes
    from raynovation_cohorts c join raynovation_tracks t on t.key = c.track_key
    where c.id = $1
  `, [id]);
  return result.rows[0] || null;
}

export async function getCalendarCohortBySlug(slug) {
  const result = await query(`
    select c.id::text, c.slug, c.name, c.track_key, t.label as track_label, c.status,
           to_char(c.start_date, 'YYYY-MM-DD') as start_date, c.duration_weeks, c.time_zone,
           left(c.monday_time::text, 5) as monday_time,
           left(c.thursday_time::text, 5) as thursday_time, c.duration_minutes
    from raynovation_cohorts c join raynovation_tracks t on t.key = c.track_key
    where c.slug = $1
  `, [slug]);
  return result.rows[0] || null;
}

export async function getCalendarCohortPath(id) {
  const result = await query('select slug from raynovation_cohorts where id = $1', [id]);
  return '/admin/raynovation/calendar/' + encodeURIComponent(result.rows[0]?.slug || String(id));
}

export async function getCohortSessions(id, { nextOnly = false, pilotWeek = null } = {}) {
  const result = await query(`
    select s.id::text, s.title, s.description, s.facilitator, s.join_url, s.status,
           s.starts_at, s.starts_at + s.duration_minutes * interval '1 minute' as ends_at,
           s.duration_minutes, s.generated, s.edited, s.starts_at > now() as future,
           s.previous_starts_at is not null as rescheduled,
           to_char(s.previous_starts_at at time zone c.time_zone, 'YYYY-MM-DD') as previous_date,
           to_char(s.previous_starts_at at time zone c.time_zone, 'HH24:MI') as previous_time,
           to_char(s.starts_at at time zone c.time_zone, 'YYYY-MM-DD') as session_date,
           to_char(s.starts_at at time zone c.time_zone, 'HH24:MI') as start_time,
           to_char((s.starts_at + s.duration_minutes * interval '1 minute') at time zone c.time_zone, 'HH24:MI') as end_time,
           to_char((s.starts_at + s.duration_minutes * interval '1 minute') at time zone c.time_zone, 'YYYY-MM-DD') as end_date
    from raynovation_calendar_sessions s join raynovation_cohorts c on c.id = s.cohort_id
    where s.cohort_id = $1 and (not $2::boolean or (s.status = 'scheduled' and s.starts_at > now()))
      and ($3::int is null or ((s.starts_at at time zone c.time_zone)::date >= c.start_date + ($3::int - 1) * 7
        and (s.starts_at at time zone c.time_zone)::date < c.start_date + $3::int * 7))
    order by s.starts_at, s.id limit case when $2::boolean then 1 else null end
  `, [id, nextOnly, pilotWeek]);
  return result.rows;
}

export async function getCohortMembers(id) {
  const result = await query(`
    select m.id::text, u.name, s.email
    from raynovation_cohort_memberships m
    join raynovation_students s on s.user_id = m.student_user_id
    join "user" u on u.id = s.user_id
    where m.cohort_id = $1 and m.ended_at is null order by u.name, s.email
  `, [id]);
  return result.rows;
}

export async function getStudentCalendar(student, options = {}) {
  if (!['accepted', 'selected'].includes(student.status)) return null;
  try {
    const result = await query(`
      select c.id::text, c.name, c.time_zone, to_char(c.start_date, 'YYYY-MM-DD') as start_date,
        t.label as track_label, pilot.week_number as pilot_week,
        to_char(c.start_date + (pilot.week_number - 1) * 7, 'YYYY-MM-DD') as pilot_start
      from raynovation_cohorts c
      join raynovation_tracks t on t.key = c.track_key
      left join raynovation_cohort_pilots pilot on pilot.cohort_id = c.id and pilot.status = 'active'
      where c.id = ${studentTrackCalendarSql('$1')}
      limit 1
    `, [student.track_key]);
    const cohort = result.rows[0];
    if (!cohort) return null;
    const [sessions, attendance] = await Promise.all([
      getCohortSessions(cohort.id, { ...options, pilotWeek: cohort.pilot_week }),
      query(`select a.session_id::text from raynovation_class_attendance a
        join raynovation_calendar_sessions s on s.id = a.session_id
        where s.cohort_id = $1 and a.student_user_id = $2`, [cohort.id, student.user_id]),
    ]);
    const joined = new Set(attendance.rows.map((row) => row.session_id));
    return { cohort, sessions: sessions.map((session) => ({ ...session, attended: joined.has(session.id) })) };
  } catch (error) {
    if (error.code === '42P01') return null;
    throw error;
  }
}

export async function lockCalendarCohort(client, id) {
  const result = await client.query(
    `select id::text, track_key, time_zone, to_char(start_date, 'YYYY-MM-DD') as start_date,
      left(monday_time::text, 5) as monday_time, left(thursday_time::text, 5) as thursday_time,
      duration_minutes from raynovation_cohorts where id = $1 for update`, [id],
  );
  if (!result.rows[0]) throw new CalendarInputError('This cohort could not be found.');
  return result.rows[0];
}

export async function assertCalendarSlot(client, cohortId, startsAt, minutes, excludedId = null) {
  const result = await client.query(`
    select 1 from raynovation_calendar_sessions
    where cohort_id = $1 and status = 'scheduled'
      and ($4::bigint is null or id <> $4::bigint)
      and starts_at < $2::timestamptz + $3::int * interval '1 minute'
      and starts_at + duration_minutes * interval '1 minute' > $2::timestamptz
    limit 1
  `, [cohortId, startsAt, minutes, excludedId]);
  if (result.rows.length) throw new CalendarInputError('This time overlaps another class in the cohort. Choose a different time.');
}
