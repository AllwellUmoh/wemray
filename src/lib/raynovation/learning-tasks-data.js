import { EFFECTIVE_DEADLINE } from './task-deadlines';
import { query } from '@/lib/db';
import { LEARNING_KINDS } from './learning-tasks';
import { PILOT_TASK_WINDOW_SQL } from './learning-pilot';
import { studentTrackCalendarSql } from './track-calendar';

const TASK_FIELDS = `
  t.id::text, t.cohort_id::text, t.kind, t.title, t.instructions, t.resources,
  t.suggested_minutes, t.text_alternative,
  t.submission_mode, t.graded, t.rubric, t.status, t.template_key,
  c.name as cohort_name, c.track_key, c.time_zone,
  to_char(t.release_at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as release_date,
  to_char(t.release_at at time zone 'Africa/Lagos', 'HH24:MI') as release_time,
  to_char(t.due_at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as due_date,
  to_char(t.due_at at time zone 'Africa/Lagos', 'HH24:MI') as due_time,
  to_char(t.release_at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as calendar_date,
  t.release_at, t.due_at, (t.status = 'published' and t.release_at <= now()) as is_open,
  (t.due_at is not null and t.due_at <= now()) as is_overdue
`;

export function validLearningKind(kind) {
  return LEARNING_KINDS.includes(kind);
}

export async function listAdminLearningTasks({ cohortId = null, kind = null, status = null, dueFrom = null, dueTo = null, reviewState = null, trackKeys = null } = {}) {
  const result = await query(`
    select ${TASK_FIELDS}, t.quiz_questions,
      (select count(*)::int from raynovation_learning_submissions s
        where s.task_id = t.id and s.review_state = 'submitted'
          and not exists (select 1 from raynovation_learning_submissions newer
            where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id and newer.version > s.version)) as pending_count,
      (select count(*)::int from raynovation_learning_completions p where p.task_id = t.id) as completion_count,
      (select count(*)::int from raynovation_learning_completions p
        where p.task_id = t.id and p.review_state = 'pending' and t.submission_mode = 'complete') as pending_completion_count
    from raynovation_learning_tasks t join raynovation_cohorts c on c.id = t.cohort_id
    where t.archived_at is null and ($1::bigint is null or t.cohort_id = $1)
      and ($2::text is null or t.kind = $2) and ($3::text is null or t.status = $3)
      and ($4::date is null or (t.due_at at time zone 'Africa/Lagos')::date >= $4)
      and ($5::date is null or (t.due_at at time zone 'Africa/Lagos')::date <= $5)
      and ($6::text is null or (t.submission_mode = 'complete' and exists (
        select 1 from raynovation_learning_completions p where p.task_id = t.id
        and (case when p.review_state = 'pending' then 'submitted' else p.review_state end) = $6
      )) or exists (
        select 1 from raynovation_learning_submissions s where s.task_id = t.id and s.review_state = $6
        and not exists (select 1 from raynovation_learning_submissions newer
          where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id and newer.version > s.version)
      ))
      and ($7::text[] is null or c.track_key = any($7::text[]))
    order by t.release_at desc, t.id desc
  `, [cohortId, kind, status, dueFrom, dueTo, reviewState, trackKeys]);
  return result.rows;
}

export async function getAdminLearningTask(id) {
  const result = await query(`
    select ${TASK_FIELDS}, t.quiz_questions,
      (select count(*)::int from raynovation_learning_completions p where p.task_id = t.id) as completion_count
    from raynovation_learning_tasks t
    join raynovation_cohorts c on c.id = t.cohort_id where t.id = $1 and t.archived_at is null
  `, [id]);
  return result.rows[0] || null;
}

export async function listStudentLearningTasks(student, taskId = null, { highlights = false } = {}) {
  if (!['accepted', 'selected'].includes(student.status)) return [];
  try {
    const result = await query(`
      select ${TASK_FIELDS}, p.completed_at, p.reflection,
        coalesce(latest.review_state, case when p.completed_at is not null and t.submission_mode = 'complete'
          then case when p.review_state = 'pending' then 'submitted' else p.review_state end end) as review_state,
        latest.score, latest.submitted_at,
        p.score as completion_score, p.feedback as completion_feedback, p.reviewed_at as completion_reviewed_at,
        coalesce(p.reviewer_name, marker.name) as completion_reviewer,
        p.review_draft is not null as review_started,
        ${EFFECTIVE_DEADLINE} as effective_due_at,
        (${EFFECTIVE_DEADLINE} <= now()) as is_submission_closed,
        to_char(c.start_date, 'YYYY-MM-DD') as cohort_start_date
      from raynovation_cohorts c
      join raynovation_learning_tasks t on t.cohort_id = c.id
      left join raynovation_cohort_pilots pilot on pilot.cohort_id = c.id and pilot.status = 'active'
      left join raynovation_learning_completions p on p.task_id = t.id and p.student_user_id = $1
      left join "user" marker on marker.id = p.reviewer_user_id
      left join lateral (
        select review_state, score, submitted_at, revised_due_at from raynovation_learning_submissions
        where task_id = t.id and student_user_id = $1 order by version desc limit 1
      ) latest on true
      where c.id = ${studentTrackCalendarSql('$2')}
        and t.status = 'published' and t.archived_at is null and ($3::bigint is null or t.id = $3)
        and ${PILOT_TASK_WINDOW_SQL}
        and (not $4::boolean or (p.completed_at is null
          and t.status = 'published'
          and (latest.review_state is null or latest.review_state = 'returned')
          and ${EFFECTIVE_DEADLINE} > now()))
      order by effective_due_at, t.id
      limit case when $4::boolean then 3 else null end
    `, [student.user_id, student.track_key, taskId, highlights]);
    return result.rows.map((row) => {
      const day = (date) => new Date(date + 'T00:00:00Z').getTime() / 86400000;
      return { ...row, due_at: row.effective_due_at,
        is_overdue: row.is_submission_closed, week_number: Math.floor((day(row.release_date) - day(row.cohort_start_date)) / 7) + 1 };
    });
  } catch (error) {
    if (error.code === '42P01') return [];
    throw error;
  }
}

export async function getStudentTaskHistory(taskId, studentId) {
  const result = await query(`
    select id::text, version, response_text, response_url, task_snapshot, submitted_at,
           review_state, feedback, score, criterion_scores, reviewed_at, revised_due_at, reviewer_name
    from raynovation_learning_submissions where task_id = $1 and student_user_id = $2 order by version desc
  `, [taskId, studentId]);
  return result.rows;
}

export async function getLearningQuizQuestions(taskId) {
  const result = await query('select quiz_questions from raynovation_learning_tasks where id = $1', [taskId]);
  return (result.rows[0]?.quiz_questions || []).map(({ question, options }) => ({ question, options }));
}

export async function listAdminTaskSubmissions(taskId, state = null, search = '') {
  const result = await query(`
    select s.id::text, s.version, s.review_state, s.score, s.submitted_at, s.reviewed_at,
           u.name, st.email,
           not exists (select 1 from raynovation_learning_submissions newer
             where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id
               and newer.version > s.version) as is_latest
    from raynovation_learning_submissions s
    join raynovation_students st on st.user_id = s.student_user_id join "user" u on u.id = st.user_id
    where s.task_id = $1 and ($2::text is null or s.review_state = $2)
      and ($3::text = '' or u.name ilike '%' || $3 || '%' or st.email ilike '%' || $3 || '%')
    order by s.submitted_at desc, s.id desc
  `, [taskId, state, search]);
  return result.rows;
}

export async function listAdminTaskCompletions(taskId, reviewerId = null) {
  const result = await query(`
    select p.student_user_id, p.reflection, p.completed_at, p.review_state, p.score, p.feedback, p.reviewed_at, u.name, st.email,
           q.answers, q.question_snapshot, case when p.draft_by = $2 then p.review_draft end as draft
    from raynovation_learning_completions p
    join raynovation_students st on st.user_id = p.student_user_id join "user" u on u.id = st.user_id
    left join raynovation_learning_quiz_attempts q on q.task_id = p.task_id and q.student_user_id = p.student_user_id
    where p.task_id = $1 order by p.review_state, p.completed_at desc
  `, [taskId, reviewerId]);
  return result.rows;
}

export async function getAdminTaskSubmission(taskId, submissionId, reviewerId = null) {
  const result = await query(`
    select s.id::text, s.task_id::text, s.version, s.review_state, s.score, s.feedback, s.response_text,
           s.response_url, s.task_snapshot, s.submitted_at, u.name, st.email,
           case when s.draft_by = $3 then s.review_draft end as draft,
           to_char(s.revised_due_at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as revised_due_date,
           to_char(s.revised_due_at at time zone 'Africa/Lagos', 'HH24:MI') as revised_due_time,
           not exists (select 1 from raynovation_learning_submissions newer
             where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id
               and newer.version > s.version) as is_latest
    from raynovation_learning_submissions s
    join raynovation_students st on st.user_id = s.student_user_id join "user" u on u.id = st.user_id
    join raynovation_learning_tasks t on t.id = s.task_id join raynovation_cohorts c on c.id = t.cohort_id
    where s.task_id = $1 and s.id = $2
  `, [taskId, submissionId, reviewerId]);
  return result.rows[0] || null;
}

export function formatTaskMoment(value, zone) {
  if (!value) return 'No deadline';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value));
}
