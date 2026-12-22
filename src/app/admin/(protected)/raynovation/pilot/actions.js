'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { calendarTransaction, CalendarInputError } from '@/lib/raynovation/learning-calendar-data';
import { PILOT_CHECKS } from '@/lib/raynovation/learning-pilot';
import { cancelCohortPilot, reviewCohortPilot, startCohortPilot } from '@/lib/raynovation/learning-pilot-workflow';

function field(data, key) {
  return String(data.get(key) || '').trim();
}

async function perform(work) {
  try { return { result: await calendarTransaction(work) }; }
  catch (error) {
    if (error instanceof CalendarInputError) return { error: error.message };
    console.error('Unable to update Raynovation pilot', error);
    return { error: 'The pilot could not be updated. Please try again.' };
  }
}

function finish(result, notice) {
  revalidatePath('/admin/raynovation/pilot');
  revalidatePath('/admin/raynovation/calendar', 'layout');
  revalidatePath('/raynovation/student', 'layout');
  redirect('/admin/raynovation/pilot?cohort=' + result.id + '&week=' + result.week + '&notice=' + notice);
}

export async function startPilotAction(_state, data) {
  await requireAdmin();
  const response = await perform((client) => startCohortPilot(client, {
    id: field(data, 'cohort_id'), week: Number(field(data, 'week')), confirmed: data.get('confirm') === 'on',
  }));
  if (response.error) return response;
  finish(response.result, 'started');
}

export async function reviewPilotAction(_state, data) {
  await requireAdmin();
  const response = await perform((client) => reviewCohortPilot(client, {
    id: field(data, 'cohort_id'),
    checklist: Object.fromEntries(PILOT_CHECKS.map(([key]) => [key, data.get('check_' + key) === 'on'])),
    notes: field(data, 'notes'), release: field(data, 'intent') === 'release', confirmed: data.get('confirm_release') === 'on',
  }));
  if (response.error) return response;
  finish(response.result, response.result.release ? 'released' : 'saved');
}

export async function cancelPilotAction(_state, data) {
  await requireAdmin();
  const response = await perform((client) => cancelCohortPilot(client, {
    id: field(data, 'cohort_id'), confirmed: data.get('confirm') === 'on',
  }));
  if (response.error) return response;
  finish(response.result, 'cancelled');
}
