import { isCalendarId } from './learning-calendar.js';
import { CalendarInputError } from './learning-errors.js';
import { calendarStart } from './calendar-time-db.js';
import { PILOT_TASK_WINDOW_SQL } from './learning-pilot.js';
import { calculateRubricScore } from './learning-tasks.js';
import { gradeLearningQuiz, studentTrackCalendarSql } from './track-calendar.js';
import { getCollaborationMembers } from './collaboration.js';

async function lockStudentTask(client, student, taskId) {
  if (!isCalendarId(taskId) || !['accepted', 'selected'].includes(student.status)) {
    throw new CalendarInputError('This activity is unavailable.');
  }
  const result = await client.query(`
    select t.*, t.release_at <= now() as is_open
    from raynovation_learning_tasks t join raynovation_cohorts c on c.id = t.cohort_id
    left join raynovation_cohort_pilots pilot on pilot.cohort_id = c.id and pilot.status = 'active'
    where t.id = $1 and c.id = ${studentTrackCalendarSql('$2')}
      and c.status = 'published' and t.status = 'published' and ${PILOT_TASK_WINDOW_SQL} for update of t
  `, [taskId, student.track_key]);
  const task = result.rows[0];
  if (!task || !task.is_open) throw new CalendarInputError('This activity is not open yet.');
  return task;
}

export async function recordLearningCompletion(client, student, { taskId, completed, reflection = '' }) {
  const task = await lockStudentTask(client, student, taskId);
  if (task.kind === 'quiz') throw new CalendarInputError('Submit the quiz to complete this activity.');
  if (task.submission_mode !== 'complete') throw new CalendarInputError('This activity requires a submission.');
  if (completed) {
    if (reflection.length > 2000) {
      throw new CalendarInputError('Keep your reflection under 2,000 characters.');
    }
    await client.query(`
      insert into raynovation_learning_completions (task_id, student_user_id, reflection) values ($1, $2, $3)
      on conflict (task_id, student_user_id) do nothing
    `, [taskId, student.user_id, reflection]);
  } else {
    const issued = await client.query(`select 1 from raynovation_learning_certificates
      where cohort_id = $1 and student_user_id = $2`, [task.cohort_id, student.user_id]);
    if (issued.rowCount) throw new CalendarInputError('Completed activities cannot be changed after a certificate is issued.');
    await client.query('delete from raynovation_learning_completions where task_id = $1 and student_user_id = $2', [taskId, student.user_id]);
  }
  return taskId;
}

export async function submitLearningQuiz(client, student, { taskId, answers }) {
  const task = await lockStudentTask(client, student, taskId);
  if (task.kind !== 'quiz') throw new CalendarInputError('This activity is not a quiz.');
  const result = gradeLearningQuiz(task.quiz_questions, answers);
  if (!result) throw new CalendarInputError('Answer every question before submitting.');
  const inserted = await client.query(`
    insert into raynovation_learning_quiz_attempts (task_id, student_user_id, answers, question_snapshot, score)
    values ($1, $2, $3::jsonb, $4::jsonb, $5) on conflict do nothing returning task_id
  `, [taskId, student.user_id, JSON.stringify(answers), JSON.stringify(task.quiz_questions), result.score]);
  if (!inserted.rowCount) throw new CalendarInputError('You have already submitted this quiz.');
  await client.query(`
    insert into raynovation_learning_completions (task_id, student_user_id) values ($1, $2)
    on conflict do nothing
  `, [taskId, student.user_id]);
  return taskId;
}

export async function submitLearningWork(client, student, { taskId, text, rawUrl }) {
  const task = await lockStudentTask(client, student, taskId);
  if (task.submission_mode !== 'submit') throw new CalendarInputError('This activity does not accept submissions.');
  if ((!text && !rawUrl) || text.length > 20000 || rawUrl.length > 2048) {
    throw new CalendarInputError('Add a text response or a link. Keep the response under 20,000 characters.');
  }
  let url = '';
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error();
      url = parsed.toString();
    } catch { throw new CalendarInputError('Enter a complete web link for your work.'); }
  }
  const previous = await client.query(`
    select version, review_state, revised_due_at from raynovation_learning_submissions
    where task_id = $1 and student_user_id = $2 order by version desc limit 1
  `, [taskId, student.user_id]);
  const deadline = previous.rows[0]?.revised_due_at || task.due_at;
  if (task.template_key?.match(/^weekly-week-[1-5]-friday-task$/)
    && deadline && new Date(deadline).getTime() <= Date.now()) {
    throw new CalendarInputError('The Sunday 12:00 AM deadline for this Friday task has passed.');
  }
  if (previous.rows[0] && previous.rows[0].review_state !== 'returned') {
    throw new CalendarInputError('Your work is already submitted. You can revise it if the team returns it.');
  }
  const snapshot = {
    title: task.title, instructions: task.instructions, resources: task.resources,
    graded: task.graded, rubric: task.rubric, dueAt: task.due_at,
  };
  const members = task.kind === 'collaboration'
    ? await getCollaborationMembers(client, taskId, student.user_id) : [student.user_id];
  if (task.kind === 'collaboration' && members.length < 2) {
    throw new CalendarInputError('Your team has not been paired yet. Please contact the Raynovation team.');
  }
  await client.query(`
    insert into raynovation_learning_submissions
      (task_id, student_user_id, version, response_text, response_url, task_snapshot, revised_due_at)
    select $1, member, $3, $4, $5, $6::jsonb, $7 from unnest($2::text[]) as member
  `, [taskId, members, (previous.rows[0]?.version || 0) + 1, text, url, JSON.stringify(snapshot), previous.rows[0]?.revised_due_at || null]);
  return taskId;
}

export async function reviewLearningWork(client, { taskId, submissionId, state, feedback, rawScore, rawCriterionScores, revised }) {
  if (!isCalendarId(taskId) || !isCalendarId(submissionId)) throw new CalendarInputError('Choose a valid learning item.');
  const taskResult = await client.query(`
    select t.release_at, t.kind, c.time_zone from raynovation_learning_tasks t
    join raynovation_cohorts c on c.id = t.cohort_id where t.id = $1 for update of t
  `, [taskId]);
  const task = taskResult.rows[0];
  if (!task) throw new CalendarInputError('This activity could not be found.');
  const result = await client.query(`
    select s.* from raynovation_learning_submissions s where s.id = $1 and s.task_id = $2
    and not exists (select 1 from raynovation_learning_submissions newer
      where newer.task_id = s.task_id and newer.student_user_id = s.student_user_id and newer.version > s.version)
    for update
  `, [submissionId, taskId]);
  const submission = result.rows[0];
  if (!submission) throw new CalendarInputError('Only the latest submission can be reviewed.');
  if (!['returned', 'reviewed'].includes(state) || !feedback || feedback.length > 10000) {
    throw new CalendarInputError('Choose a review outcome and add feedback.');
  }
  let score = null;
  let criterionScores = [];
  let revisedDue = submission.revised_due_at;
  if (state === 'returned') {
    revisedDue = null;
    if (revised) {
      revisedDue = await calendarStart(client, revised.date, revised.time, task.time_zone);
      if (revisedDue < task.release_at) throw new CalendarInputError('The revised deadline must follow the activity release.');
    }
  }
  const snapshot = submission.task_snapshot;
  if (state === 'reviewed') {
    if (snapshot.graded && snapshot.rubric?.length) {
      try { criterionScores = JSON.parse(rawCriterionScores); } catch { throw new CalendarInputError('Enter a score for each rubric criterion.'); }
      score = calculateRubricScore(snapshot.rubric, criterionScores);
      if (score === null) throw new CalendarInputError('Enter a score between 0 and 100 for every criterion.');
    } else {
      score = Number(rawScore);
      if (!rawScore || !Number.isFinite(score) || score < 0 || score > 100) throw new CalendarInputError('Enter a score between 0 and 100.');
    }
  }
  await client.query(`
    update raynovation_learning_submissions set review_state = $2, feedback = $3, score = $4,
      criterion_scores = $5::jsonb, reviewed_at = now(), revised_due_at = $6 where id = $1
  `, [submissionId, state, feedback, score, JSON.stringify(criterionScores), revisedDue]);
  if (task.kind === 'collaboration') {
    const members = await getCollaborationMembers(client, taskId, submission.student_user_id);
    await client.query(`
      update raynovation_learning_submissions set review_state = $4, feedback = $5, score = $6,
        criterion_scores = $7::jsonb, reviewed_at = now(), revised_due_at = $8
      where task_id = $1 and version = $2 and student_user_id = any($3::text[])
    `, [taskId, submission.version, members, state, feedback, score, JSON.stringify(criterionScores), revisedDue]);
  }
  return { taskId, submissionId };
}
