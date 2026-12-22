import { isCalendarId } from './learning-calendar.js';
import { CalendarInputError } from './learning-errors.js';
import { pilotChecklistComplete } from './learning-pilot.js';
import { getCohortPilot, getFullReleaseMissingLinks, getPilotSnapshot } from './learning-pilot-data.js';

async function lockCohort(client, id) {
  if (!isCalendarId(id)) throw new CalendarInputError('Choose a valid cohort.');
  const result = await client.query(`
    select id::text, status, time_zone, duration_weeks, to_char(start_date, 'YYYY-MM-DD') as start_date
    from raynovation_cohorts where id = $1 for update
  `, [id]);
  if (!result.rows[0]) throw new CalendarInputError('This cohort could not be found.');
  return result.rows[0];
}

export async function startCohortPilot(client, { id, week, confirmed }) {
  const cohort = await lockCohort(client, id);
  const previous = await getCohortPilot(cohort.id, client);
  if (cohort.status !== 'draft' || (previous && previous.status !== 'cancelled')) {
    throw new CalendarInputError('Start a pilot with a draft cohort that has no active or completed pilot.');
  }
  if (!confirmed) throw new CalendarInputError('Confirm the sample-week release first.');
  const snapshot = await getPilotSnapshot(cohort, week, client);
  if (!snapshot) throw new CalendarInputError('Choose a week within this cohort.');
  if (!snapshot.readiness.ready) throw new CalendarInputError('Complete the readiness checks before starting the pilot.');
  await client.query(`
    insert into raynovation_cohort_pilots (cohort_id, week_number, status)
    values ($1, $2, 'active')
    on conflict (cohort_id) do update set week_number = excluded.week_number, status = 'active',
      checklist = '{}'::jsonb, started_at = now(), ended_at = null, updated_at = now()
  `, [cohort.id, week]);
  await client.query("update raynovation_cohorts set status = 'published', updated_at = now() where id = $1", [cohort.id]);
  return { id: cohort.id, week };
}

export async function reviewCohortPilot(client, { id, checklist, notes, release, confirmed }) {
  const cohort = await lockCohort(client, id);
  const pilot = await getCohortPilot(cohort.id, client);
  if (!pilot || pilot.status !== 'active') throw new CalendarInputError('There is no active pilot for this cohort.');
  if (notes.length > 10000) throw new CalendarInputError('Keep pilot notes under 10,000 characters.');
  if (release) {
    if (!pilotChecklistComplete(checklist) || !confirmed) throw new CalendarInputError('Complete the pilot checklist and confirm the full release.');
    if (await getFullReleaseMissingLinks(cohort.id, client)) {
      throw new CalendarInputError('Add meeting links to all scheduled classes before the full release.');
    }
  }
  await client.query(`
    update raynovation_cohort_pilots set checklist = $2::jsonb, notes = $3,
      status = case when $4::boolean then 'completed' else status end,
      ended_at = case when $4::boolean then now() else ended_at end, updated_at = now()
    where cohort_id = $1
  `, [cohort.id, JSON.stringify(checklist), notes, release]);
  return { id: cohort.id, week: pilot.week_number, release };
}

export async function cancelCohortPilot(client, { id, confirmed }) {
  const cohort = await lockCohort(client, id);
  const pilot = await getCohortPilot(cohort.id, client);
  if (!pilot || pilot.status !== 'active') throw new CalendarInputError('There is no active pilot to return to draft.');
  if (!confirmed) throw new CalendarInputError('Confirm the return to draft.');
  await client.query("update raynovation_cohort_pilots set status = 'cancelled', ended_at = now(), updated_at = now() where cohort_id = $1", [cohort.id]);
  await client.query("update raynovation_cohorts set status = 'draft', updated_at = now() where id = $1", [cohort.id]);
  return { id: cohort.id, week: pilot.week_number };
}
