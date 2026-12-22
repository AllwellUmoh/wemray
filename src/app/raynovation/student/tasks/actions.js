'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { calendarTransaction, CalendarInputError } from '@/lib/raynovation/learning-calendar-data';
import { recordLearningCompletion, submitLearningWork } from '@/lib/raynovation/learning-workflow';

function field(data, name) {
  return String(data.get(name) || '').trim();
}

async function currentStudent() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  return student;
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
  const response = await perform((client) => recordLearningCompletion(client, student, {
    taskId: field(data, 'task_id'), completed: field(data, 'completed') === 'yes', reflection: field(data, 'reflection'),
  }));
  if (response.error) return response;
  finish(response.result, 'updated');
}

export async function submitLearningWorkAction(_state, data) {
  const student = await currentStudent();
  const response = await perform((client) => submitLearningWork(client, student, {
    taskId: field(data, 'task_id'), text: field(data, 'response_text'), rawUrl: field(data, 'response_url'),
  }));
  if (response.error) return response;
  finish(response.result, 'submitted');
}
