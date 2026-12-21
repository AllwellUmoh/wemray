'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { isCalendarId, isDateOnly, isCalendarTime } from '@/lib/raynovation/learning-calendar';
import { calendarStart, calendarTransaction, CalendarInputError, lockCalendarCohort } from '@/lib/raynovation/learning-calendar-data';
import { calculateRubricScore, digitalMarketingActivities, LEARNING_KINDS } from '@/lib/raynovation/learning-tasks';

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
  revalidatePath('/admin/raynovation/calendar', 'layout');
  revalidatePath('/raynovation/student', 'layout');
}

export async function saveLearningTaskAction(_state, data) {
  await requireAdmin();
  const response = await perform(async (client) => {
    const taskId = field(data, 'task_id') ? idField(data, 'task_id') : null;
    const cohortId = idField(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, cohortId);
    let existing = null;
    if (taskId) {
      const result = await client.query('select * from raynovation_learning_tasks where id = $1 and cohort_id = $2 for update', [taskId, cohortId]);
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
    const releaseAt = await calendarStart(client, release.date, release.time, cohort.time_zone);
    const dueAt = due ? await calendarStart(client, due.date, due.time, cohort.time_zone) : null;
    if (dueAt && dueAt < releaseAt) throw new CalendarInputError('The deadline must be on or after the release time.');
    if (existing && (status === 'draft' || mode !== existing.submission_mode)) {
      const activity = await client.query(`
        select 1 from raynovation_learning_submissions where task_id = $1
        union all select 1 from raynovation_learning_completions where task_id = $1 limit 1
      `, [taskId]);
      if (activity.rows.length) throw new CalendarInputError('Keep this task published with its original response format because students have already worked on it.');
    }
    const values = [cohortId, kind, title, instructions, JSON.stringify(resources), mode, graded, JSON.stringify(rubric), releaseAt, dueAt, status, minutes, alternative];
    if (taskId) {
      await client.query(`
        update raynovation_learning_tasks set kind = $2, title = $3, instructions = $4, resources = $5::jsonb,
          submission_mode = $6, graded = $7, rubric = $8::jsonb, release_at = $9, due_at = $10,
          status = $11, suggested_minutes = $12, text_alternative = $13, updated_at = now() where id = $14 and cohort_id = $1
      `, [...values, taskId]);
      return taskId;
    }
    const result = await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, kind, title, instructions, resources, submission_mode, graded, rubric, release_at, due_at, status, suggested_minutes, text_alternative)
      values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8::jsonb, $9, $10, $11, $12, $13) returning id::text
    `, values);
    return result.rows[0].id;
  });
  if (response.error) return response;
  refresh(response.result);
  redirect('/admin/raynovation/tasks/' + response.result + '?saved=1');
}

export async function generateDigitalActivitiesAction(_state, data) {
  await requireAdmin();
  const response = await perform(async (client) => {
    const cohortId = idField(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, cohortId);
    const result = await client.query(
      "select to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks from raynovation_cohorts where id = $1", [cohortId],
    );
    const settings = result.rows[0];
    if (cohort.track_key !== 'digital-marketing' || settings.duration_weeks !== 6) {
      throw new CalendarInputError('This starter set requires a six-week Digital Marketing cohort.');
    }
    const items = digitalMarketingActivities(settings.start_date);
    const invalid = await client.query(`
      select 1 from jsonb_to_recordset($1::jsonb) as x("releaseDate" date, "releaseTime" time, "dueDate" date, "dueTime" time)
      where (((("releaseDate" + "releaseTime") at time zone $2) at time zone $2) <> "releaseDate" + "releaseTime")
         or ("dueDate" is not null and (((("dueDate" + "dueTime") at time zone $2) at time zone $2) <> "dueDate" + "dueTime"))
      limit 1
    `, [JSON.stringify(items), cohort.time_zone]);
    if (invalid.rows.length) throw new CalendarInputError('A starter activity falls at an unavailable local time.');
    const inserted = await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, template_key, kind, title, instructions, submission_mode, graded, rubric, release_at, due_at)
      select $1, x.key, x.kind, x.title, x.instructions, x.mode, x.mode = 'submit', coalesce(x.rubric, '[]'::jsonb),
        (x."releaseDate" + x."releaseTime") at time zone $2,
        (x."dueDate" + x."dueTime") at time zone $2
      from jsonb_to_recordset($3::jsonb) as x(
        key text, kind text, title text, instructions text, mode text, rubric jsonb,
        "releaseDate" date, "releaseTime" time, "dueDate" date, "dueTime" time)
      on conflict (cohort_id, template_key) do nothing returning id
    `, [cohortId, cohort.time_zone, JSON.stringify(items)]);
    return { cohortId, count: inserted.rowCount };
  });
  if (response.error) return response;
  refresh();
  redirect('/admin/raynovation/tasks?cohort=' + response.result.cohortId + '&generated=' + response.result.count);
}

export async function reviewLearningSubmissionAction(_state, data) {
  await requireAdmin();
  const response = await perform(async (client) => {
    const taskId = idField(data, 'task_id');
    const submissionId = idField(data, 'submission_id');
    const taskResult = await client.query(`
      select t.release_at, c.time_zone from raynovation_learning_tasks t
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
    const state = field(data, 'review_state');
    const feedback = field(data, 'feedback');
    if (!['returned', 'reviewed'].includes(state) || !feedback || feedback.length > 10000) {
      throw new CalendarInputError('Choose a review outcome and add feedback.');
    }
    let score = null;
    let criterionScores = [];
    let revisedDue = submission.revised_due_at;
    if (state === 'returned') {
      const revised = dateTime(data, 'revised_due_date', 'revised_due_time', true);
      revisedDue = null;
      if (revised) {
        revisedDue = await calendarStart(client, revised.date, revised.time, task.time_zone);
        if (revisedDue < task.release_at) throw new CalendarInputError('The revised deadline must follow the activity release.');
      }
    }
    const snapshot = submission.task_snapshot;
    if (state === 'reviewed' && snapshot.graded) {
      if (snapshot.rubric?.length) {
        try { criterionScores = JSON.parse(field(data, 'criterion_scores')); } catch { throw new CalendarInputError('Enter a score for each rubric criterion.'); }
        score = calculateRubricScore(snapshot.rubric, criterionScores);
        if (score === null) throw new CalendarInputError('Enter a score between 0 and 100 for every criterion.');
      } else {
        const raw = field(data, 'score');
        score = Number(raw);
        if (!raw || !Number.isFinite(score) || score < 0 || score > 100) throw new CalendarInputError('Enter a score between 0 and 100.');
      }
    }
    await client.query(`
      update raynovation_learning_submissions set review_state = $2, feedback = $3, score = $4,
        criterion_scores = $5::jsonb, reviewed_at = now(), revised_due_at = $6 where id = $1
    `, [submissionId, state, feedback, score, JSON.stringify(criterionScores), revisedDue]);
    return { taskId, submissionId };
  });
  if (response.error) return response;
  refresh(response.result.taskId);
  redirect('/admin/raynovation/tasks/' + response.result.taskId + '/submissions/' + response.result.submissionId + '?saved=1');
}
