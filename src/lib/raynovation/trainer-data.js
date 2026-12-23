import { query } from '@/lib/db';
import { studentTrackCalendarSql } from './track-calendar.js';

export async function listTrainerStudents(trackKeys) {
  const keys = Array.isArray(trackKeys) && trackKeys.length ? trackKeys : [];
  if (!keys.length) return [];
  const cohortId = studentTrackCalendarSql('latest.track_key');
  const result = await query(`
    with latest as (
      select distinct on (lower(email)) email, track_key, track_label, status, created_at
      from raynovation_applications
      where status <> 'deleted'
      order by lower(email), created_at desc, id desc
    )
    select st.user_id, st.email, u.name, latest.track_key, latest.track_label, latest.status,
      latest.created_at as applied_at,
      (select count(*)::int from raynovation_calendar_sessions cs
       where cs.cohort_id = ${cohortId} and cs.status = 'scheduled') as class_count,
      (select count(*)::int from raynovation_class_attendance ca
       join raynovation_calendar_sessions cs on cs.id = ca.session_id
       where ca.student_user_id = st.user_id and cs.cohort_id = ${cohortId} and cs.status = 'scheduled') as attended_count,
      work.task_count, work.completed_count, work.pending_count
    from latest
    join raynovation_students st on st.email = lower(latest.email)
    join "user" u on u.id = st.user_id
    cross join lateral (
      select count(*) filter (where t.status = 'published')::int as task_count,
        count(*) filter (where t.status = 'published' and
          (p.completed_at is not null or sub.review_state = 'reviewed'))::int as completed_count,
        count(*) filter (where p.review_state = 'pending' or sub.review_state = 'submitted')::int as pending_count
      from raynovation_learning_tasks t
      left join raynovation_learning_completions p on p.task_id = t.id and p.student_user_id = st.user_id
      left join lateral (
        select review_state from raynovation_learning_submissions
        where task_id = t.id and student_user_id = st.user_id order by version desc limit 1
      ) sub on true
      where t.cohort_id = ${cohortId} and t.archived_at is null
    ) work
    where latest.status in ('accepted', 'selected') and latest.track_key = any($1::text[])
    order by latest.track_label, u.name, st.email
  `, [keys]);
  return result.rows.map((student) => ({
    ...student,
    attendance_percent: student.class_count ? Math.round(student.attended_count / student.class_count * 100) : null,
    task_percent: student.task_count ? Math.round(student.completed_count / student.task_count * 100) : null,
  }));
}

export async function getTrainerStudentProfile(userId, trackKeys) {
  const keys = Array.isArray(trackKeys) && trackKeys.length ? trackKeys : [];
  if (!keys.length) return null;
  const result = await query(`
    select st.user_id, st.email, u.name, latest.track_key, latest.track_label, latest.status, latest.created_at as applied_at
    from raynovation_students st join "user" u on u.id = st.user_id
    join lateral (
      select a.track_key, a.track_label, a.status, a.created_at
      from raynovation_applications a where lower(a.email) = lower(st.email) and a.status <> 'deleted'
      order by a.created_at desc, a.id desc limit 1
    ) latest on true
    where st.user_id = $1 and latest.track_key = any($2::text[]) and latest.status in ('accepted', 'selected')
    limit 1
  `, [userId, keys]);
  return result.rows[0] || null;
}

export async function listTrainerStudentWork(userId, trackKeys) {
  const keys = Array.isArray(trackKeys) && trackKeys.length ? trackKeys : [];
  if (!keys.length) return { completions: [], submissions: [] };
  const [completionResult, submissionResult] = await Promise.all([
    query(`
      select t.id::text as task_id, t.title, t.kind, c.name as cohort_name, c.time_zone, c.track_key,
        p.completed_at, p.reflection, p.review_state, p.score, p.feedback, p.reviewed_at
      from raynovation_learning_completions p
      join raynovation_learning_tasks t on t.id = p.task_id
      join raynovation_cohorts c on c.id = t.cohort_id
      where p.student_user_id = $1 and c.track_key = any($2::text[]) and t.archived_at is null
      order by p.completed_at desc, t.id desc
    `, [userId, keys]),
    query(`
      select s.id::text, s.task_id::text, s.version, s.response_text, s.response_url, s.submitted_at,
        s.review_state, s.score, s.feedback, s.reviewed_at, s.task_snapshot->>'title' as title,
        c.name as cohort_name, c.time_zone, c.track_key
      from raynovation_learning_submissions s
      join raynovation_learning_tasks t on t.id = s.task_id
      join raynovation_cohorts c on c.id = t.cohort_id
      where t.archived_at is null and s.student_user_id = $1 and c.track_key = any($2::text[])
        and not exists (select 1 from raynovation_learning_submissions newer
          where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id and newer.version > s.version)
      order by s.submitted_at desc, s.id desc
    `, [userId, keys]),
  ]);
  return { completions: completionResult.rows, submissions: submissionResult.rows };
}
