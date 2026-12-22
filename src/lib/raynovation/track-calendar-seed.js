import { trackActivities, trackClasses } from './track-curriculum.js';
import { digitalMarketingActivities } from './learning-tasks.js';
import { addCalendarDays } from './learning-calendar.js';
import { insertWeeklyMaterials } from './weekly-calendar-update.js';

export async function insertTrackActivities(client, cohort, status = 'draft', { weekly = true } = {}) {
  let items = trackActivities(cohort.track_key, cohort.start_date, cohort.duration_weeks);
  if (!items.length) return 0;
  if (weekly) items = items.filter((item) => !/^track-week-[1-5]-practice$/.test(item.key));
  let digitalCount = 0;
  if (cohort.track_key === 'digital-marketing') {
    const original = digitalMarketingActivities(cohort.start_date)
      .filter((item) => !weekly || item.kind !== 'video')
      .map((item) => weekly && /-wednesday$/.test(item.key)
        ? { ...item, releaseDate: addCalendarDays(item.releaseDate, 3) } : item);
    const inserted = await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, template_key, kind, title, instructions, submission_mode, graded, rubric, release_at, due_at, status)
      select $1, x.key, x.kind, x.title, x.instructions, x.mode, x.mode = 'submit', coalesce(x.rubric, '[]'::jsonb),
        (x."releaseDate" + x."releaseTime") at time zone $2,
        (x."dueDate" + x."dueTime") at time zone $2, $3
      from jsonb_to_recordset($4::jsonb) as x(key text, kind text, title text, instructions text, mode text,
        rubric jsonb, "releaseDate" date, "releaseTime" time, "dueDate" date, "dueTime" time)
      on conflict (cohort_id, template_key) do nothing returning id
    `, [cohort.id, cohort.time_zone, status, JSON.stringify(original)]);
    digitalCount = inserted.rowCount;
    items = items.filter((item) => item.kind === 'quiz');
  }
  const result = await client.query(`
    insert into raynovation_learning_tasks
      (cohort_id, template_key, kind, title, instructions, submission_mode, release_at, status, quiz_questions)
    select $1, x.key, x.kind, x.title, x.instructions, 'complete',
      (x.date + time '09:00') at time zone $2, $3, coalesce(x.questions, '[]'::jsonb)
    from jsonb_to_recordset($4::jsonb)
      as x(key text, kind text, title text, instructions text, date date, questions jsonb)
    on conflict (cohort_id, template_key) do nothing returning id
  `, [cohort.id, cohort.time_zone, status, JSON.stringify(items)]);
  const materials = weekly ? await insertWeeklyMaterials(client, cohort, status) : 0;
  return result.rowCount + digitalCount + materials;
}

// Use the published Digital Marketing timetable as the starting timetable.
// Existing track calendars and manually edited activities are preserved.
export async function seedTrackCalendarsInTransaction(client) {
    await client.query('select pg_advisory_xact_lock(781623904)');
    const reference = (await client.query(`
      select id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date,
        duration_weeks, time_zone, monday_time::text, thursday_time::text, duration_minutes
      from raynovation_cohorts where track_key = 'digital-marketing' and status = 'published'
        and duration_weeks = 6 order by start_date desc, id desc limit 1
    `)).rows[0];
    if (!reference) {
      return { created: 0, note: 'A published six-week Digital Marketing calendar is needed as the timetable reference.' };
    }
    const tracks = (await client.query(`
      select key, label from raynovation_tracks where is_active
      and key in ('web-design-development', 'graphics-product-design', 'ai-essential') order by sort_order
    `)).rows;
    let created = 0;
    let activities = 0;
    for (const track of tracks) {
      const existing = await client.query('select 1 from raynovation_cohorts where track_key = $1 limit 1', [track.key]);
      if (existing.rows.length) continue;
      const cohort = (await client.query(`
        insert into raynovation_cohorts
          (track_key, name, start_date, duration_weeks, time_zone, monday_time, thursday_time, duration_minutes, status)
        values ($1, $2, $3, 6, $4, $5, $6, $7, 'published')
        returning id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks, time_zone
      `, [track.key, track.label + ' · 1.0', reference.start_date, reference.time_zone,
        reference.monday_time, reference.thursday_time, reference.duration_minutes])).rows[0];
      const classes = trackClasses(track.key, cohort.start_date, 6).map((item, index) => ({
        ...item, time: index % 2 ? reference.thursday_time : reference.monday_time,
      }));
      await client.query(`
        insert into raynovation_calendar_sessions (cohort_id, title, starts_at, duration_minutes, generated)
        select $1, x.title, (x.date + x.time) at time zone $2, $3, true
        from jsonb_to_recordset($4::jsonb) as x(title text, date date, time time)
      `, [cohort.id, cohort.time_zone, reference.duration_minutes, JSON.stringify(classes)]);
      activities += await insertTrackActivities(client, cohort, 'published', { weekly: false });
      created += 1;
    }
    // Move untouched starter activities off weekends. Preserve student work.
    await client.query(`
      with moved as (
        select t.id,
          case
            when extract(isodow from t.release_at at time zone c.time_zone) > 5 then
              ((t.release_at at time zone c.time_zone)::date
                - (extract(isodow from t.release_at at time zone c.time_zone)::int - 5)
                + (t.release_at at time zone c.time_zone)::time) at time zone c.time_zone
            when t.template_key ~ '^week-[0-9]+-wednesday$'
              and extract(isodow from t.release_at at time zone c.time_zone) = 3
              then ((t.release_at at time zone c.time_zone) - interval '1 day') at time zone c.time_zone
            else t.release_at end as release_at,
          case when extract(isodow from t.due_at at time zone c.time_zone) > 5 then
            ((t.due_at at time zone c.time_zone)::date
              - (extract(isodow from t.due_at at time zone c.time_zone)::int - 5)
              + (t.due_at at time zone c.time_zone)::time) at time zone c.time_zone
            else t.due_at end as due_at
        from raynovation_learning_tasks t join raynovation_cohorts c on c.id = t.cohort_id
        where c.track_key = 'digital-marketing' and t.template_key ~ '^week-[0-9]+-(wednesday|saturday|project)$'
          and t.release_at > now()
          and not exists (select 1 from raynovation_learning_completions p where p.task_id = t.id)
          and not exists (select 1 from raynovation_learning_submissions s where s.task_id = t.id)
      )
      update raynovation_learning_tasks t set release_at = m.release_at, due_at = m.due_at, updated_at = now()
      from moved m where t.id = m.id and (t.release_at <> m.release_at or t.due_at is distinct from m.due_at)
        and (m.due_at is null or m.due_at >= m.release_at)
    `);
    const referenceCohort = { ...reference, track_key: 'digital-marketing' };
    // Preserve the existing Digital Marketing activities and add only its quizzes.
    const quizzes = trackActivities('digital-marketing', reference.start_date).filter((item) => item.kind === 'quiz');
    const inserted = await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, template_key, kind, title, instructions, submission_mode, release_at, status, quiz_questions)
      select $1, x.key, x.kind, x.title, x.instructions, 'complete',
        (x.date + time '09:00') at time zone $2, 'published', x.questions
      from jsonb_to_recordset($3::jsonb)
        as x(key text, kind text, title text, instructions text, date date, questions jsonb)
      on conflict (cohort_id, template_key) do nothing returning id
    `, [referenceCohort.id, referenceCohort.time_zone, JSON.stringify(quizzes)]);
    activities += inserted.rowCount;
    return { created, activities };
}

export async function seedTrackCalendars(pool) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await seedTrackCalendarsInTransaction(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
