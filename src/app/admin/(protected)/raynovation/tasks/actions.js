'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageRaynovationTrack, requireRaynovationStaff, trainerPath } from '@/lib/raynovation/trainer-auth';
import { isCalendarId, isDateOnly, isCalendarTime } from '@/lib/raynovation/learning-calendar';
import { calendarStart, calendarTransaction, CalendarInputError, lockCalendarCohort } from '@/lib/raynovation/learning-calendar-data';
import { LEARNING_KINDS } from '@/lib/raynovation/learning-tasks';
import { reviewLearningWork } from '@/lib/raynovation/learning-workflow';
import { isWeekday, parseLearningQuiz } from '@/lib/raynovation/track-calendar';
import { hasTrackCurriculum } from '@/lib/raynovation/track-curriculum';
import { insertTrackActivities } from '@/lib/raynovation/track-calendar-seed';

function field(data, name) {
  return String(data.get(name) || '').trim();
}

function idField(data, name) {
  const id = field(data, name);
  if (!isCalendarId(id)) throw new CalendarInputError('Choose a valid learning item.');
  return id;
}

function parseResources(raw, kind, published) {
  let items;
  try { items = JSON.parse(raw || '[]'); } catch { throw new CalendarInputError('Check the resource links.'); }
  if (!Array.isArray(items) || items.length > 6) throw new CalendarInputError('Add up to six resource links.');
  const resources = items.filter((item) => item && (item.label || item.url)).map((item) => {
    const label = String(item.label || '').trim();
    const rawUrl = String(item.url || '').trim();
    let url;
    try { url = new URL(rawUrl); } catch { throw new CalendarInputError('Enter a complete URL for each resource.'); }
    if (!label || label.length > 120 || rawUrl.length > 2048 || !['https:', 'http:'].includes(url.protocol)) {
      throw new CalendarInputError('Each resource needs a label and a complete web URL.');
    }
    return { label, url: url.toString() };
  });
  const youtube = resources.some(({ url }) => ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(new URL(url).hostname));
  if (kind === 'video' && published && !youtube) throw new CalendarInputError('Add a YouTube link before publishing a video activity.');
  return resources;
}

function parseRubric(raw, graded) {
  if (!graded || !raw) return [];
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length > 12) throw new CalendarInputError('Use up to 12 rubric criteria.');
  const rubric = lines.map((line) => {
    const separator = line.lastIndexOf('=');
    const label = line.slice(0, separator).trim();
    const weight = Number(line.slice(separator + 1).trim());
    if (separator < 1 || !label || label.length > 120 || !Number.isInteger(weight) || weight < 1 || weight > 100) {
      throw new CalendarInputError('Write each rubric criterion as a label and weight, such as Copywriting = 20.');
    }
    return { label, weight };
  });
  if (rubric.length && rubric.reduce((sum, item) => sum + item.weight, 0) !== 100) {
    throw new CalendarInputError('Rubric weights must add up to 100.');
  }
  return rubric;
}

function dateTime(data, dateKey, timeKey, optional = false) {
  const date = field(data, dateKey);
  const time = field(data, timeKey);
  if (optional && !date && !time) return null;
  if (!isDateOnly(date) || date < '2000-01-01' || date > '2100-12-31' || !isCalendarTime(time)) {
    throw new CalendarInputError('Choose a valid date and time for each schedule field.');
  }
  return { date, time };
}

async function perform(work) {
  try { return { result: await calendarTransaction(work) }; }
  catch (error) {
    if (error instanceof CalendarInputError) return { error: error.message };
    console.error('Unable to save Raynovation learning task', error);
    return { error: 'The learning task could not be saved. Please try again.' };
  }
}

function refresh(taskId = null) {
  revalidatePath('/admin/raynovation/tasks');
  if (taskId) revalidatePath('/admin/raynovation/tasks/' + taskId);
  revalidatePath('/trainer/tasks');
  if (taskId) revalidatePath('/trainer/tasks/' + taskId);
  revalidatePath('/admin/raynovation/calendar', 'layout');
  revalidatePath('/trainer/calendar', 'layout');
  revalidatePath('/raynovation/student', 'layout');
}

export async function saveLearningTaskAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const taskId = field(data, 'task_id') ? idField(data, 'task_id') : null;
    const cohortId = idField(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, cohortId);
    if (!canManageRaynovationTrack(staff, cohort.track_key)) throw new CalendarInputError('You do not have access to this track.');
    let existing = null;
    if (taskId) {
      const result = await client.query('select * from raynovation_learning_tasks where id = $1 and cohort_id = $2 and archived_at is null for update', [taskId, cohortId]);
      existing = result.rows[0];
      if (!existing) throw new CalendarInputError('This task could not be found.');
    }
    const kind = field(data, 'kind');
    const title = field(data, 'title');
    const instructions = field(data, 'instructions');
    const mode = field(data, 'submission_mode');
    const graded = data.get('graded') === 'on';
    const status = field(data, 'status');
    if (!LEARNING_KINDS.includes(kind) || !['complete', 'submit'].includes(mode) || !['draft', 'published', 'cancelled'].includes(status)) {
      throw new CalendarInputError('Choose a valid activity type, response format and publication status.');
    }
    if (status === 'cancelled' && (!existing || existing.status === 'draft')) {
      throw new CalendarInputError('Publish an activity before cancelling it.');
    }
    if (!title || title.length > 160 || instructions.length > 10000 || (status === 'published' && !instructions)) {
      throw new CalendarInputError('Add a title and instructions before publishing. Keep the title under 160 characters.');
    }
    if (graded && mode !== 'submit') throw new CalendarInputError('Only submitted work can be graded.');
    if (kind === 'quiz' && mode !== 'complete') throw new CalendarInputError('Quizzes are completed by submitting answers.');
    if ((kind === 'collaboration' || existing?.kind === 'collaboration') && (kind !== 'collaboration' || existing?.kind !== 'collaboration' || mode !== 'submit')) {
      throw new CalendarInputError('Create collaboration projects from the calendar. Their response format cannot be changed.');
    }
    const questions = kind === 'quiz' ? parseLearningQuiz(field(data, 'quiz_questions'), status === 'published') : [];
    if (!questions) throw new CalendarInputError('Add valid quiz questions, options and correct answers.');
    const resources = parseResources(field(data, 'resources'), kind, status === 'published');
    const rubric = parseRubric(field(data, 'rubric'), graded);
    const minutesRaw = field(data, 'suggested_minutes');
    const minutes = minutesRaw ? Number(minutesRaw) : null;
    const alternative = field(data, 'text_alternative');
    if ((minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 480)) || alternative.length > 10000) {
      throw new CalendarInputError('Use a viewing time from 1 to 480 minutes and keep the text alternative under 10,000 characters.');
    }
    const release = dateTime(data, 'release_date', 'release_time');
    const due = dateTime(data, 'due_date', 'due_time', mode !== 'submit');
    if (!isWeekday(release.date) || (due && !isWeekday(due.date))) {
      throw new CalendarInputError('Learning activities must open and be due on weekdays.');
    }
    const releaseAt = await calendarStart(client, release.date, release.time, cohort.time_zone);
    const dueAt = due ? await calendarStart(client, due.date, due.time, cohort.time_zone) : null;
    if (dueAt && dueAt < releaseAt) throw new CalendarInputError('The deadline must be on or after the release time.');
    if (existing && (status === 'draft' || mode !== existing.submission_mode || kind !== existing.kind)) {
      const activity = await client.query(`
        select 1 from raynovation_learning_submissions where task_id = $1
        union all select 1 from raynovation_learning_completions where task_id = $1 limit 1
      `, [taskId]);
      if (activity.rows.length) throw new CalendarInputError('Keep this task published with its original response format because students have already worked on it.');
    }
    const values = [cohortId, kind, title, instructions, JSON.stringify(resources), mode, graded, JSON.stringify(rubric), releaseAt, dueAt, status, minutes, alternative, JSON.stringify(questions)];
    if (taskId) {
      await client.query(`
        update raynovation_learning_tasks set kind = $2, title = $3, instructions = $4, resources = $5::jsonb,
          submission_mode = $6, graded = $7, rubric = $8::jsonb, release_at = $9, due_at = $10,
          status = $11, suggested_minutes = $12, text_alternative = $13, quiz_questions = $14::jsonb,
          updated_at = now() where id = $15 and cohort_id = $1
      `, [...values, taskId]);
      return taskId;
    }
    const result = await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, kind, title, instructions, resources, submission_mode, graded, rubric, release_at, due_at, status, suggested_minutes, text_alternative, quiz_questions)
      values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14::jsonb) returning id::text
    `, values);
    return result.rows[0].id;
  });
  if (response.error) return response;
  refresh(response.result);
  redirect(trainerPath(staff, '/admin/raynovation/tasks/' + response.result + '?saved=1'));
}

export async function archiveCancelledTaskAction(data) {
  const staff = await requireRaynovationStaff();
  const taskId = String(data.get('task_id') || '');
  const destination = trainerPath(staff, '/admin/raynovation/tasks');
  if (!isCalendarId(taskId)) redirect(destination + '?error=invalid-task');
  try {
    await calendarTransaction(async (client) => {
      const task = await client.query(`select c.track_key from raynovation_learning_tasks t
        join raynovation_cohorts c on c.id = t.cohort_id where t.id = $1 for update of t`, [taskId]);
      if (!task.rows[0] || !canManageRaynovationTrack(staff, task.rows[0].track_key)) throw new CalendarInputError('You do not have access to this task.');
      await client.query(`
        update raynovation_learning_tasks set archived_at = now(), updated_at = now()
        where id = $1 and status = 'cancelled' and archived_at is null
      `, [taskId]);
    });
  } catch (error) {
    console.error('Cancelled Raynovation task could not be archived', error);
    redirect(destination + '?error=archive-failed');
  }
  refresh();
  redirect(destination);
}

export async function generateTrackActivitiesAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const id = idField(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, id);
    if (!canManageRaynovationTrack(staff, cohort.track_key)) throw new CalendarInputError('You do not have access to this track.');
    const settings = (await client.query(
      "select to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks from raynovation_cohorts where id = $1", [id],
    )).rows[0];
    if (!hasTrackCurriculum(cohort.track_key) || settings.duration_weeks !== 6) {
      throw new CalendarInputError('Choose a six-week cohort for one of the four starter tracks.');
    }
    return { id, count: await insertTrackActivities(client, { ...cohort, ...settings }, 'draft') };
  });
  if (response.error) return response;
  refresh();
  redirect(trainerPath(staff, '/admin/raynovation/tasks?cohort=' + response.result.id + '&generated=' + response.result.count));
}

export async function reviewLearningSubmissionAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const taskId = idField(data, 'task_id');
    const submissionId = idField(data, 'submission_id');
    const access = await client.query(`select c.track_key from raynovation_learning_tasks t
      join raynovation_cohorts c on c.id = t.cohort_id where t.id = $1 for update of t`, [taskId]);
    if (!access.rows[0] || !canManageRaynovationTrack(staff, access.rows[0].track_key)) throw new CalendarInputError('You do not have access to this task.');
    const state = field(data, 'review_state');
    return reviewLearningWork(client, {
      taskId, submissionId, state, feedback: field(data, 'feedback'),
      rawScore: field(data, 'score'), rawCriterionScores: field(data, 'criterion_scores'),
      revised: state === 'returned' ? dateTime(data, 'revised_due_date', 'revised_due_time', true) : null,
    });
  });
  if (response.error) return response;
  refresh(response.result.taskId);
  redirect(trainerPath(staff, '/admin/raynovation/tasks/' + response.result.taskId + '/submissions/' + response.result.submissionId + '?saved=1'));
}

export async function reviewLearningCompletionAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const taskId = idField(data, 'task_id');
    const studentUserId = field(data, 'student_user_id');
    const scoreText = field(data, 'score');
    const feedback = field(data, 'feedback');
    if (!studentUserId || studentUserId.length > 128) throw new CalendarInputError('Choose a valid student completion.');
    const score = Number(scoreText);
    if (!scoreText || !Number.isFinite(score) || score < 0 || score > 100) throw new CalendarInputError('Enter a score between 0 and 100.');
    if (!feedback || feedback.length > 10000) throw new CalendarInputError('Add feedback for the student.');
    const task = await client.query(`select c.track_key, t.kind, t.submission_mode from raynovation_learning_tasks t
      join raynovation_cohorts c on c.id = t.cohort_id where t.id = $1 for update of t`, [taskId]);
    if (!task.rows[0] || !canManageRaynovationTrack(staff, task.rows[0].track_key)) throw new CalendarInputError('You do not have access to this task.');
    if (task.rows[0].submission_mode !== 'complete' || task.rows[0].kind === 'quiz') throw new CalendarInputError('This activity is not reviewed as a completion.');
    const updated = await client.query(`update raynovation_learning_completions
      set review_state = 'reviewed', score = $3, feedback = $4, reviewer_user_id = $5, reviewed_at = now()
      where task_id = $1 and student_user_id = $2 returning task_id::text`, [taskId, studentUserId, score, feedback, staff.user.id]);
    if (!updated.rows[0]) throw new CalendarInputError('The student has not marked this task complete.');
    return taskId;
  });
  if (response.error) return response;
  refresh(response.result);
  revalidatePath('/raynovation/student/tasks/' + response.result);
  return { success: true };
}
