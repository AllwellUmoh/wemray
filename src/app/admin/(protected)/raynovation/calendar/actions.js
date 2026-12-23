'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { canManageRaynovationTrack, requireRaynovationStaff, trainerPath } from '@/lib/raynovation/trainer-auth';
import {
  addCalendarDays, calendarWeekStart, isCalendarTime, isCalendarTimeZone, isDateOnly, makeCalendarSessions,
} from '@/lib/raynovation/learning-calendar';
import {
  assertCalendarSlot, calendarStart, calendarTransaction, CalendarInputError, getCalendarCohortPath, lockCalendarCohort,
} from '@/lib/raynovation/learning-calendar-data';
import { slugify } from '@/lib/slugify';
import { updateCalendarSession } from '@/lib/raynovation/calendar-session-db';
import { hasTrackCurriculum, trackClasses } from '@/lib/raynovation/track-curriculum';
import { insertTrackActivities } from '@/lib/raynovation/track-calendar-seed';
import { createOrPairCollaboration } from '@/lib/raynovation/collaboration';

function value(data, key) {
  return String(data.get(key) || '').trim();
}

function idValue(data, key) {
  const id = value(data, key);
  if (!/^[1-9]\d{0,17}$/.test(id)) throw new CalendarInputError('Choose a valid calendar item.');
  return id;
}

function textValue(data, key, label, max, required = false) {
  const text = value(data, key);
  if ((required && !text) || text.length > max) {
    throw new CalendarInputError(label + ' must ' + (required ? 'contain 1 to ' : 'contain at most ') + max + ' characters.');
  }
  return text;
}

function numberValue(data, key, label, min, max) {
  const raw = value(data, key);
  const number = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new CalendarInputError(label + ' must be between ' + min + ' and ' + max + '.');
  }
  return number;
}

function dateValue(data, key) {
  const date = value(data, key);
  if (!isDateOnly(date) || date < '2000-01-01' || date > '2100-12-31') throw new CalendarInputError('Choose a valid date.');
  return date;
}

function timeValue(data, key) {
  const time = value(data, key);
  if (!isCalendarTime(time)) throw new CalendarInputError('Choose a valid class start time.');
  return time;
}

function joinUrlValue(data, key = 'join_url') {
  const raw = value(data, key);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (raw.length <= 2048 && ['https:', 'http:'].includes(url.protocol)) return url.toString();
  } catch {}
  throw new CalendarInputError('Enter a complete meeting link, starting with https:// or http://.');
}

async function perform(work) {
  try {
    return { result: await calendarTransaction(work) };
  } catch (error) {
    if (error instanceof CalendarInputError) return { error: error.message };
    if (error.code === '23505') return { error: 'This student already belongs to an active cohort.' };
    console.error('Unable to save Raynovation calendar', error);
    return { error: 'The calendar could not be saved. Please try again.' };
  }
}

async function refresh(id) {
  revalidatePath('/admin/raynovation');
  revalidatePath('/admin/raynovation/calendar');
  revalidatePath(await getCalendarCohortPath(id));
  revalidatePath('/trainer');
  revalidatePath('/trainer/calendar');
  revalidatePath('/raynovation/student', 'layout');
}

async function uniqueCalendarSlug(client, trackKey, startDate) {
  await client.query('select pg_advisory_xact_lock(774420401)');
  const base = slugify(trackKey + '-' + startDate, 'raynovation-program');
  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const candidate = suffix === 1 ? base : base + '-' + suffix;
    const result = await client.query('select 1 from raynovation_cohorts where slug = $1', [candidate]);
    if (!result.rows.length) return candidate;
  }
  throw new Error('Unable to create a unique calendar URL.');
}

export async function createCollaborationAction(_state, data) {
  await requireAdmin();
  const response = await perform((client) => createOrPairCollaboration(client, idValue(data, 'cohort_id')));
  if (response.error) return response;
  const cohortId = value(data, 'cohort_id');
  await refresh(cohortId);
  revalidatePath('/admin/raynovation/tasks');
  return { success: true, groups: response.result.groups, waiting: response.result.waiting };
}

async function validateLocalSlots(client, dates, times, zone, futureOnly = false) {
  const result = await client.query(`
    select 1 from unnest($1::date[], $2::time[]) as v(day, clock)
    where ((((day + clock) at time zone $3) at time zone $3) <> day + clock)
       or ($4::boolean and ((day + clock) at time zone $3) <= now())
    limit 1
  `, [dates, times, zone, futureOnly]);
  if (result.rows.length) throw new CalendarInputError('One or more times are unavailable or in the past. Choose another time.');
}

export async function createCohortAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const name = textValue(data, 'name', 'Cohort name', 120, true);
    const track = value(data, 'track_key');
    const start = dateValue(data, 'start_date');
    const weeks = numberValue(data, 'duration_weeks', 'Duration in weeks', 1, 52);
    const zone = value(data, 'time_zone');
    const monday = timeValue(data, 'monday_time');
    const thursday = timeValue(data, 'thursday_time');
    const minutes = numberValue(data, 'duration_minutes', 'Class length', 15, 720);
    const joinUrl = joinUrlValue(data);
    const outline = data.get('use_outline') === 'on';
    if (calendarWeekStart(start) !== start) throw new CalendarInputError('Choose a Monday for the cohort start date.');
    if (!isCalendarTimeZone(zone)) throw new CalendarInputError('Choose a valid timezone, such as Africa/Lagos.');
    if (outline && (!hasTrackCurriculum(track) || weeks !== 6)) {
      throw new CalendarInputError('The starter outline requires a supported track and six weeks.');
    }
    const trackResult = await client.query('select key from raynovation_tracks where key = $1 and is_active', [track]);
    if (!trackResult.rows.length) throw new CalendarInputError('Choose an active Raynovation track.');
    if (!canManageRaynovationTrack(staff, track)) throw new CalendarInputError('You do not have access to this track.');
    const slug = await uniqueCalendarSlug(client, track, start);
    const sessions = makeCalendarSessions({
      startDate: start, weeks, mondayTime: monday, thursdayTime: thursday,
      durationMinutes: minutes, useDigitalOutline: outline && track === 'digital-marketing',
    });
    if (outline && track !== 'digital-marketing') {
      const titles = trackClasses(track, start, weeks);
      sessions.forEach((session, index) => { session.title = titles[index].title; });
    }
    await validateLocalSlots(client, sessions.map((s) => s.date), sessions.map((s) => s.startTime), zone);
    const cohort = await client.query(`
      insert into raynovation_cohorts
        (slug, name, track_key, start_date, duration_weeks, time_zone, monday_time, thursday_time, duration_minutes)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id::text
    `, [slug, name, track, start, weeks, zone, monday, thursday, minutes]);
    const id = cohort.rows[0].id;
    await client.query(`
      insert into raynovation_calendar_sessions
        (cohort_id, title, description, starts_at, duration_minutes, generated, join_url)
      select $1, v.title, v.description, (v.day + v.clock) at time zone $6, $7, true, $8
      from unnest($2::text[], $3::text[], $4::date[], $5::time[]) as v(title, description, day, clock)
    `, [id, sessions.map((s) => s.title), sessions.map((s) => s.description),
      sessions.map((s) => s.date), sessions.map((s) => s.startTime), zone, minutes, joinUrl]);
    if (outline) await insertTrackActivities(client, {
      id, track_key: track, start_date: start, duration_weeks: weeks, time_zone: zone,
    }, 'draft');
    return id;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(trainerPath(staff, await getCalendarCohortPath(response.result)) + '?notice=created');
}

export async function updateCohortAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const id = idValue(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, id);
    if (!canManageRaynovationTrack(staff, cohort.track_key)) throw new CalendarInputError('You do not have access to this track.');
    const name = textValue(data, 'name', 'Cohort name', 120, true);
    const startDate = dateValue(data, 'start_date');
    if (calendarWeekStart(startDate) !== startDate) throw new CalendarInputError('Choose a Monday for the cohort start date.');
    const status = value(data, 'status');
    if (!['draft', 'published'].includes(status)) throw new CalendarInputError('Choose a valid publication status.');
    const pilot = await client.query("select 1 from raynovation_cohort_pilots where cohort_id = $1 and status = 'active'", [id]);
    if (pilot.rows.length && status !== 'published') {
      throw new CalendarInputError('Return the active pilot to draft from the Pilot page first.');
    }
    if (status === 'published') {
      const count = await client.query("select 1 from raynovation_calendar_sessions where cohort_id = $1 and status = 'scheduled' limit 1", [id]);
      if (!count.rows.length) throw new CalendarInputError('Add at least one scheduled class before publishing.');
    }
    if (startDate !== cohort.start_date) {
      const targets = await client.query(`
        select s.id::text,
          ((s.starts_at at time zone $2)::date - $3::date) / 7 as week_index,
          extract(isodow from s.starts_at at time zone $2)::int as weekday
        from raynovation_calendar_sessions s
        where s.cohort_id = $1 and s.generated and not s.edited and s.status = 'scheduled'
          and not exists (select 1 from raynovation_class_attendance a where a.session_id = s.id)
      `, [id, cohort.time_zone, cohort.start_date]);
      const rows = targets.rows;
      const dates = rows.map((session) => addCalendarDays(startDate,
        Number(session.week_index) * 7 + (session.weekday === 4 ? 3 : 0)));
      const times = rows.map((session) => session.weekday === 4 ? cohort.thursday_time : cohort.monday_time);
      await validateLocalSlots(client, dates, times, cohort.time_zone);
      await client.query(`
        update raynovation_calendar_sessions s
        set previous_starts_at = case when s.starts_at <> ((v.day + v.clock) at time zone $4) then s.starts_at else s.previous_starts_at end,
            rescheduled_at = case when s.starts_at <> ((v.day + v.clock) at time zone $4) then now() else s.rescheduled_at end,
            starts_at = (v.day + v.clock) at time zone $4, updated_at = now()
        from unnest($1::bigint[], $2::date[], $3::time[]) as v(id, day, clock)
        where s.id = v.id
      `, [rows.map((session) => session.id), dates, times, cohort.time_zone]);
      const overlap = await client.query(`
        select 1 from raynovation_calendar_sessions a join raynovation_calendar_sessions b
          on a.cohort_id = b.cohort_id and a.id < b.id
        where a.cohort_id = $1 and a.status = 'scheduled' and b.status = 'scheduled'
          and a.starts_at < b.starts_at + b.duration_minutes * interval '1 minute'
          and b.starts_at < a.starts_at + a.duration_minutes * interval '1 minute'
        limit 1
      `, [id]);
      if (overlap.rows.length) throw new CalendarInputError('The new start date makes classes overlap an individually scheduled class. Adjust the individual class first.');

      const tasks = await client.query(`
        select id::text, template_key, to_char(release_at at time zone $2, 'HH24:MI') as release_time,
          to_char(due_at at time zone $2, 'HH24:MI') as due_time
        from raynovation_learning_tasks t
        where cohort_id = $1 and (template_key ~ '^weekly-week-[1-5]-(video|friday-task)$'
            or template_key = 'track-collaboration-weeks-4-6')
          and status in ('draft', 'published') and archived_at is null
          and not exists (select 1 from raynovation_learning_completions p where p.task_id = t.id)
          and not exists (select 1 from raynovation_learning_submissions s where s.task_id = t.id)
      `, [id, cohort.time_zone]);
      for (const task of tasks.rows) {
        if (task.template_key === 'track-collaboration-weeks-4-6') {
          const releaseAt = await calendarStart(client, addCalendarDays(startDate, 21), task.release_time, cohort.time_zone);
          const dueAt = await calendarStart(client, addCalendarDays(startDate, 39), task.due_time || '18:00', cohort.time_zone);
          await client.query('update raynovation_learning_tasks set release_at = $2, due_at = $3, updated_at = now() where id = $1',
            [task.id, releaseAt, dueAt]);
          continue;
        }
        const match = task.template_key.match(/^weekly-week-(\d+)-(video|friday-task)$/);
        const weekOffset = (Number(match[1]) - 1) * 7;
        const isFridayTask = match[2] === 'friday-task';
        const releaseDate = addCalendarDays(startDate, weekOffset + (isFridayTask ? 4 : 1));
        const releaseAt = await calendarStart(client, releaseDate, task.release_time, cohort.time_zone);
        const dueAt = isFridayTask
          ? await calendarStart(client, addCalendarDays(startDate, weekOffset + 6), '00:00', cohort.time_zone) : null;
        await client.query('update raynovation_learning_tasks set release_at = $2, due_at = $3, updated_at = now() where id = $1',
          [task.id, releaseAt, dueAt]);
      }
    }
    await client.query('update raynovation_cohorts set name = $2, start_date = $3, status = $4, updated_at = now() where id = $1',
      [id, name, startDate, status]);
    return id;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(trainerPath(staff, await getCalendarCohortPath(response.result)) + '?notice=updated');
}

export async function saveSessionAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const cohortId = idValue(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, cohortId);
    if (!canManageRaynovationTrack(staff, cohort.track_key)) throw new CalendarInputError('You do not have access to this track.');
    const sessionId = value(data, 'session_id') ? idValue(data, 'session_id') : null;
    if (sessionId) {
      const exists = await client.query('select 1 from raynovation_calendar_sessions where id = $1 and cohort_id = $2', [sessionId, cohortId]);
      if (!exists.rows.length) throw new CalendarInputError('This class could not be found.');
    }
    const title = textValue(data, 'title', 'Class title', 160, true);
    const description = textValue(data, 'description', 'Description', 4000);
    const facilitator = textValue(data, 'facilitator', 'Facilitator', 120);
    const date = dateValue(data, 'session_date');
    const time = timeValue(data, 'start_time');
    const minutes = numberValue(data, 'duration_minutes', 'Class length', 15, 720);
    const link = joinUrlValue(data);
    const status = value(data, 'status') || 'scheduled';
    if (!['scheduled', 'cancelled'].includes(status)) throw new CalendarInputError('Choose a valid class status.');
    const startsAt = await calendarStart(client, date, time, cohort.time_zone);
    if (status === 'scheduled') await assertCalendarSlot(client, cohortId, startsAt, minutes, sessionId);
    if (sessionId) {
      await updateCalendarSession(client, {
        id: sessionId, cohortId, title, description, facilitator, startsAt, minutes, link, status,
      });
    } else {
      await client.query(`
        insert into raynovation_calendar_sessions
          (cohort_id, title, description, facilitator, starts_at, duration_minutes, join_url, status, edited)
        values ($1, $2, $3, $4, $5, $6, $7, $8, true)
      `, [cohortId, title, description, facilitator, startsAt, minutes, link, status]);
    }
    return cohortId;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(trainerPath(staff, await getCalendarCohortPath(response.result)) + '?notice=session');
}

export async function updateSeriesAction(_state, data) {
  const staff = await requireRaynovationStaff();
  const response = await perform(async (client) => {
    const id = idValue(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, id);
    if (!canManageRaynovationTrack(staff, cohort.track_key)) throw new CalendarInputError('You do not have access to this track.');
    const monday = timeValue(data, 'monday_time');
    const thursday = timeValue(data, 'thursday_time');
    const minutes = numberValue(data, 'duration_minutes', 'Class length', 15, 720);
    const sharedLink = joinUrlValue(data, 'shared_join_url');
    if (data.get('confirm_series') !== 'on') throw new CalendarInputError('Confirm the affected classes before saving.');
    const targets = await client.query(`
      select id::text, to_char(starts_at at time zone $2, 'YYYY-MM-DD') as day,
             extract(isodow from starts_at at time zone $2)::int as weekday
      from raynovation_calendar_sessions
      where cohort_id = $1 and generated and not edited and status = 'scheduled' and starts_at > now()
    `, [id, cohort.time_zone]);
    const rows = targets.rows;
    const dates = rows.map((s) => s.day);
    const times = rows.map((s) => s.weekday === 1 ? monday : thursday);
    await validateLocalSlots(client, dates, times, cohort.time_zone, true);
    await client.query(`
      update raynovation_calendar_sessions s
      set previous_starts_at = case when s.starts_at <> ((v.day + v.clock) at time zone $4) then s.starts_at else s.previous_starts_at end,
          rescheduled_at = case when s.starts_at <> ((v.day + v.clock) at time zone $4) then now() else s.rescheduled_at end,
          starts_at = (v.day + v.clock) at time zone $4, duration_minutes = $5,
          join_url = case when $6::text = '' then s.join_url else $6 end, updated_at = now()
      from unnest($1::bigint[], $2::date[], $3::time[]) as v(id, day, clock)
      where s.id = v.id
    `, [rows.map((s) => s.id), dates, times, cohort.time_zone, minutes, sharedLink]);
    const overlap = await client.query(`
      select 1 from raynovation_calendar_sessions a join raynovation_calendar_sessions b
        on a.cohort_id = b.cohort_id and a.id < b.id
      where a.cohort_id = $1 and a.status = 'scheduled' and b.status = 'scheduled'
        and a.starts_at < b.starts_at + b.duration_minutes * interval '1 minute'
        and b.starts_at < a.starts_at + a.duration_minutes * interval '1 minute'
      limit 1
    `, [id]);
    if (overlap.rows.length) throw new CalendarInputError('The new times overlap another class. Adjust the times and try again.');
    await client.query(`
      update raynovation_cohorts set monday_time = $2, thursday_time = $3,
        duration_minutes = $4, updated_at = now() where id = $1
    `, [id, monday, thursday, minutes]);
    return id;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(trainerPath(staff, await getCalendarCohortPath(response.result)) + '?notice=series');
}

export async function assignStudentAction(_state, data) {
  await requireAdmin();
  const response = await perform(async (client) => {
    const id = idValue(data, 'cohort_id');
    const cohort = await lockCalendarCohort(client, id);
    const email = value(data, 'email').toLowerCase();
    if (!email || email.length > 254) throw new CalendarInputError('Enter the student’s registered email.');
    const result = await client.query(`
      select s.user_id, a.track_key, a.status
      from raynovation_students s
      join lateral (
        select track_key, status from raynovation_applications
        where lower(email) = s.email and status <> 'deleted'
        order by created_at desc, id desc limit 1
      ) a on true where s.email = $1
    `, [email]);
    const student = result.rows[0];
    if (!student || !['accepted', 'selected'].includes(student.status)) {
      throw new CalendarInputError('No scholarship-approved student was found with that email.');
    }
    if (student.track_key !== cohort.track_key) throw new CalendarInputError('The student’s selected track does not match this cohort.');
    const active = await client.query(
      'select 1 from raynovation_cohort_memberships where student_user_id = $1 and ended_at is null', [student.user_id],
    );
    if (active.rows.length) throw new CalendarInputError('This student already belongs to an active cohort.');
    await client.query('insert into raynovation_cohort_memberships (cohort_id, student_user_id) values ($1, $2)', [id, student.user_id]);
    return id;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(await getCalendarCohortPath(response.result) + '?notice=assigned');
}

export async function removeStudentAction(_state, data) {
  await requireAdmin();
  const response = await perform(async (client) => {
    const id = idValue(data, 'cohort_id');
    const membership = idValue(data, 'membership_id');
    await lockCalendarCohort(client, id);
    const result = await client.query(`
      update raynovation_cohort_memberships set ended_at = now()
      where id = $1 and cohort_id = $2 and ended_at is null returning id
    `, [membership, id]);
    if (!result.rows.length) throw new CalendarInputError('This membership could not be found.');
    return id;
  });
  if (response.error) return response;
  await refresh(response.result);
  redirect(await getCalendarCohortPath(response.result) + '?notice=removed');
}
