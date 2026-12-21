'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import { calendarTransaction, CalendarInputError } from '@/lib/raynovation/learning-calendar-data';

function field(data, name) {
  return String(data.get(name) || '').trim();
}

async function currentStudent() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  return student;
}

async function lockStudentTask(client, student, taskId) {
  if (!isCalendarId(taskId) || !['accepted', 'selected'].includes(student.status)) {
    throw new CalendarInputError('This activity is unavailable.');
  }
  const result = await client.query(`
    select t.*, t.release_at <= now() as is_open
    from raynovation_learning_tasks t join raynovation_cohorts c on c.id = t.cohort_id
    join raynovation_cohort_memberships m on m.cohort_id = c.id and m.ended_at is null
    where t.id = $1 and m.student_user_id = $2 and c.track_key = $3
      and c.status = 'published' and t.status = 'published' for update of t
  `, [taskId, student.user_id, student.track_key]);
  const task = result.rows[0];
  if (!task || !task.is_open) throw new CalendarInputError('This activity is not open yet.');
  return task;
}

async function perform(work) {
  try { return { result: await calendarTransaction(work) }; }
  catch (error) {
    if (error instanceof CalendarInputError) return { error: error.message };
    console.error('Unable to save Raynovation student activity', error);
    return { error: 'Your work could not be saved. Please try again.' };
  }
}

function finish(taskId, notice) {
  revalidatePath('/raynovation/student', 'layout');
  revalidatePath('/admin/raynovation/tasks/' + taskId);
  revalidatePath('/admin/raynovation/tasks');
  redirect('/student/tasks/' + taskId + '?' + notice + '=1');
}

export async function completeLearningActivityAction(_state, data) {
  const student = await currentStudent();
  const response = await perform(async (client) => {
    const taskId = field(data, 'task_id');
    const task = await lockStudentTask(client, student, taskId);
    if (task.submission_mode !== 'complete') throw new CalendarInputError('This activity requires a submission.');
    if (field(data, 'completed') === 'yes') {
      const reflection = field(data, 'reflection');
      if ((task.kind === 'video' && !reflection) || reflection.length > 2000) {
        throw new CalendarInputError('Add a short reflection of up to 2,000 characters.');
      }
      await client.query(`
        insert into raynovation_learning_completions (task_id, student_user_id, reflection) values ($1, $2, $3)
        on conflict (task_id, student_user_id) do nothing
      `, [taskId, student.user_id, reflection]);
    } else {
      await client.query('delete from raynovation_learning_completions where task_id = $1 and student_user_id = $2', [taskId, student.user_id]);
    }
    return taskId;
  });
  if (response.error) return response;
  finish(response.result, 'updated');
}

export async function submitLearningWorkAction(_state, data) {
  const student = await currentStudent();
  const response = await perform(async (client) => {
    const taskId = field(data, 'task_id');
    const task = await lockStudentTask(client, student, taskId);
    if (task.submission_mode !== 'submit') throw new CalendarInputError('This activity does not accept submissions.');
    const text = field(data, 'response_text');
    const rawUrl = field(data, 'response_url');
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
    if (previous.rows[0] && previous.rows[0].review_state !== 'returned') {
      throw new CalendarInputError('Your work is already submitted. You can revise it if the team returns it.');
    }
    const snapshot = {
      title: task.title, instructions: task.instructions, resources: task.resources,
      graded: task.graded, rubric: task.rubric, dueAt: task.due_at,
    };
    await client.query(`
      insert into raynovation_learning_submissions
        (task_id, student_user_id, version, response_text, response_url, task_snapshot, revised_due_at)
      values ($1, $2, $3, $4, $5, $6::jsonb, $7)
    `, [taskId, student.user_id, (previous.rows[0]?.version || 0) + 1, text, url, JSON.stringify(snapshot), previous.rows[0]?.revised_due_at || null]);
    return taskId;
  });
  if (response.error) return response;
  finish(response.result, 'submitted');
}
