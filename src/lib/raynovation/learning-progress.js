import { CalendarInputError } from './learning-errors.js';
import { isCalendarId } from './learning-calendar.js';
import { certificateReadiness, studentTrackCalendarSql } from './track-calendar.js';

export async function getLearningProgress(db, cohortId, studentId) {
  const result = await db.query(`
    select c.id::text, c.name, t.label as track_label,
      (select count(*)::int from raynovation_calendar_sessions s
        where s.cohort_id = c.id and s.status = 'scheduled') as class_count,
      (select count(*)::int from raynovation_calendar_sessions s
        join raynovation_class_attendance a on a.session_id = s.id and a.student_user_id = $2
        where s.cohort_id = c.id and s.status = 'scheduled') as attended_count,
      (select count(*)::int from raynovation_learning_tasks l
        where l.cohort_id = c.id and l.status = 'published') as task_count,
      (select count(*)::int from raynovation_learning_tasks l
        left join raynovation_learning_completions p on p.task_id = l.id and p.student_user_id = $2
        left join lateral (select review_state from raynovation_learning_submissions
          where task_id = l.id and student_user_id = $2 order by version desc limit 1) latest on true
        where l.cohort_id = c.id and l.status = 'published'
          and ((l.submission_mode = 'complete' and p.completed_at is not null)
            or (l.submission_mode = 'submit' and latest.review_state = 'reviewed'))) as completed_count,
      (now() at time zone c.time_zone)::date >= c.start_date + c.duration_weeks * 7
        and not exists (select 1 from raynovation_calendar_sessions s where s.cohort_id = c.id
          and s.status = 'scheduled' and s.starts_at + s.duration_minutes * interval '1 minute' > now())
        and not exists (select 1 from raynovation_learning_tasks l where l.cohort_id = c.id
          and l.status = 'published' and coalesce(l.due_at, l.release_at) > now())
        and not exists (select 1 from raynovation_cohort_pilots p where p.cohort_id = c.id and p.status = 'active') as ended,
      cert.reference, cert.issued_at
    from raynovation_cohorts c join raynovation_tracks t on t.key = c.track_key
    left join raynovation_learning_certificates cert on cert.cohort_id = c.id and cert.student_user_id = $2
    where c.id = $1
  `, [cohortId, studentId]);
  const row = result.rows[0];
  return row ? { ...row, ...certificateReadiness({
    classCount: row.class_count, attendedCount: row.attended_count,
    taskCount: row.task_count, completedCount: row.completed_count, ended: row.ended,
  }) } : null;
}

export async function listTrackStudents(db, cohortId) {
  const result = await db.query(`
    select s.user_id, u.name, s.email, nullif(trim(profile.certificate_name), '') as certificate_name
    from raynovation_cohorts c
    join lateral (
      select distinct on (lower(email)) email, track_key, status
      from raynovation_applications where status <> 'deleted'
      order by lower(email), created_at desc, id desc
    ) a on a.track_key = c.track_key and a.status in ('accepted', 'selected')
    join raynovation_students s on s.email = lower(a.email)
    join "user" u on u.id = s.user_id
    left join raynovation_student_profiles profile on profile.student_user_id = s.user_id
    where c.id = $1 and c.id = ${studentTrackCalendarSql('c.track_key')}
    order by u.name, s.email
  `, [cohortId]);
  return result.rows;
}

export async function getCohortProgressRoster(db, cohortId) {
  const base = await getLearningProgress(db, cohortId, null);
  if (!base) return null;
  const students = await listTrackStudents(db, cohortId);
  const attendance = await db.query(`select a.student_user_id, count(*)::int as count
      from raynovation_class_attendance a join raynovation_calendar_sessions s on s.id = a.session_id
      where s.cohort_id = $1 and s.status = 'scheduled' group by a.student_user_id`, [cohortId]);
  const completed = await db.query(`select x.student_user_id, count(*)::int as count from (
      select p.student_user_id, l.id from raynovation_learning_completions p
      join raynovation_learning_tasks l on l.id = p.task_id
      where l.cohort_id = $1 and l.status = 'published' and l.submission_mode = 'complete'
      union all
      select latest.student_user_id, l.id from raynovation_learning_tasks l
      join lateral (select distinct on (student_user_id) student_user_id, review_state
        from raynovation_learning_submissions where task_id = l.id
        order by student_user_id, version desc) latest on true
      where l.cohort_id = $1 and l.status = 'published' and l.submission_mode = 'submit'
        and latest.review_state = 'reviewed'
    ) x group by x.student_user_id`, [cohortId]);
  const certificates = (await db.query(
    'select student_user_id, reference from raynovation_learning_certificates where cohort_id = $1', [cohortId],
  )).rows;
  const byStudent = (rows) => new Map(rows.map((row) => [row.student_user_id, row]));
  const joined = byStudent(attendance.rows);
  const done = byStudent(completed.rows);
  const issued = byStudent(certificates);
  return { ...base, students: students.map((student) => {
    const attendedCount = joined.get(student.user_id)?.count || 0;
    const completedCount = done.get(student.user_id)?.count || 0;
    return { ...student, attendedCount, completedCount, reference: issued.get(student.user_id)?.reference,
      ...certificateReadiness({ classCount: base.class_count, attendedCount, taskCount: base.task_count, completedCount, ended: base.ended }) };
  }) };
}

export async function listUnmatchedTrackApplications(db) {
  const result = await db.query(`
    select a.id::text, a.first_name, a.last_name, a.track_label
    from (
      select distinct on (lower(email)) id, email, first_name, last_name, track_key, track_label, status
      from raynovation_applications where status <> 'deleted'
      order by lower(email), created_at desc, id desc
    ) a
    where a.status in ('accepted', 'selected')
      and not exists (select 1 from raynovation_cohorts c where c.track_key = a.track_key and c.status = 'published')
    order by a.last_name, a.first_name
  `);
  return result.rows;
}

export async function getStudentLearningSummary(db, student) {
  if (!['accepted', 'selected'].includes(student.status)) return { progress: null, certificates: [] };
  const cohort = (await db.query(`select ${studentTrackCalendarSql('$1')}::text as id`, [student.track_key])).rows[0];
  const [progress, certificates] = await Promise.all([
    cohort?.id ? getLearningProgress(db, cohort.id, student.user_id) : null,
    db.query(`select reference, recipient_name, track_label, attendance_percent, issued_at
      from raynovation_learning_certificates where student_user_id = $1 order by issued_at desc`, [student.user_id]),
  ]);
  return { progress, certificates: certificates.rows };
}

export async function issueLearningCertificate(client, { cohortId, studentId, issuedBy, reference }) {
  if (!isCalendarId(cohortId) || !studentId || studentId.length > 200 || !reference || !issuedBy) {
    throw new CalendarInputError('Choose a valid student and calendar.');
  }
  const cohort = (await client.query('select track_key from raynovation_cohorts where id = $1 for update', [cohortId])).rows[0];
  const student = (await listTrackStudents(client, cohortId)).find((item) => item.user_id === studentId);
  if (!cohort || !student) throw new CalendarInputError('This student does not have an active place in this track calendar.');
  const profile = (await client.query(
    'select certificate_name from raynovation_student_profiles where student_user_id = $1', [studentId],
  )).rows[0];
  const progress = await getLearningProgress(client, cohortId, studentId);
  if (!progress?.eligible) throw new CalendarInputError('Certificates require the completed programme, at least 90% attendance and every published task completed.');
  if (progress.reference) throw new CalendarInputError('A certificate has already been issued.');
  await client.query(`
    insert into raynovation_learning_certificates
      (cohort_id, student_user_id, reference, recipient_name, track_label, attendance_percent, issued_by)
    values ($1, $2, $3, $4, $5, $6, $7)
  `, [cohortId, studentId, reference, profile?.certificate_name?.trim() || student.name || student.email,
    progress.track_label, progress.attendancePercent, issuedBy]);
  return reference;
}

export async function getLiveClasses(db, student) {
  if (!['accepted', 'selected'].includes(student.status)) return [];
  const result = await db.query(`
    select s.id::text, s.title, s.starts_at, s.starts_at + s.duration_minutes * interval '1 minute' as ends_at, c.time_zone
    from raynovation_calendar_sessions s join raynovation_cohorts c on c.id = s.cohort_id
    where s.cohort_id = ${studentTrackCalendarSql('$1')} and s.status = 'scheduled'
      and s.starts_at <= now() and s.starts_at + s.duration_minutes * interval '1 minute' > now()
      and trim(s.join_url) <> ''
      and not exists (select 1 from raynovation_class_attendance a where a.session_id = s.id and a.student_user_id = $2)
    order by s.starts_at
  `, [student.track_key, student.user_id]);
  return result.rows;
}

export async function joinLearningClass(client, student, sessionId) {
  if (!isCalendarId(sessionId) || !['accepted', 'selected'].includes(student.status)) {
    throw new CalendarInputError('This class is unavailable.');
  }
  const session = (await client.query(`
    select s.id::text, s.join_url from raynovation_calendar_sessions s
    where s.id = $1 and s.cohort_id = ${studentTrackCalendarSql('$2')}
      and s.status = 'scheduled' and s.starts_at <= now()
      and s.starts_at + s.duration_minutes * interval '1 minute' > now()
      and trim(s.join_url) <> '' for share
  `, [sessionId, student.track_key])).rows[0];
  if (!session) throw new CalendarInputError('This class is not currently live.');
  let url;
  try {
    url = new URL(session.join_url);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch { throw new CalendarInputError('The class link is unavailable.'); }
  await client.query(`
    insert into raynovation_class_attendance (session_id, student_user_id) values ($1, $2)
    on conflict do nothing
  `, [sessionId, student.user_id]);
  return url.toString();
}
