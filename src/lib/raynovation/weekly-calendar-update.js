import { weeklyMaterials } from './weekly-materials.js';

export async function insertWeeklyMaterials(client, cohort, status = 'draft', fromDate = null) {
  const items = weeklyMaterials(cohort.track_key, cohort.start_date).filter((item) => !fromDate || item.date >= fromDate);
  if (!items.length || cohort.duration_weeks !== 6) return 0;
  const result = await client.query(`
    insert into raynovation_learning_tasks
      (cohort_id, template_key, kind, title, instructions, resources, submission_mode, release_at, status)
    select $1, x.key, x.kind, x.title, x.instructions, x.resources, 'complete',
      (x.date + time '09:00') at time zone $2, $3
    from jsonb_to_recordset($4::jsonb)
      as x(key text, kind text, title text, instructions text, resources jsonb, date date)
    on conflict (cohort_id, template_key) do nothing returning id
  `, [cohort.id, cohort.time_zone, status, JSON.stringify(items)]);
  return result.rowCount;
}

export async function upgradeWeeklyCalendars(pool) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(781623905)');
    const cohorts = (await client.query(`
      select id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks, time_zone,
        to_char(now() at time zone time_zone, 'YYYY-MM-DD') as today
      from raynovation_cohorts where status = 'published' and duration_weeks = 6
        and track_key in ('web-design-development','graphics-product-design','ai-essential','digital-marketing')
      order by id
    `)).rows;
    let created = 0;
    let archived = 0;
    for (const cohort of cohorts) {
      const claim = await client.query(`
        insert into raynovation_calendar_updates (cohort_id, version) values ($1, 'weekly-materials-v1')
        on conflict do nothing returning cohort_id
      `, [cohort.id]);
      if (!claim.rowCount) continue;
      created += await insertWeeklyMaterials(client, cohort, 'published', cohort.today);
      // Retire untouched starter tasks that are replaced by the Tuesday videos.
      // Existing work and manually created tasks remain intact.
      const retired = await client.query(`
        update raynovation_learning_tasks t set status = 'cancelled', archived_at = now(), updated_at = now()
        where t.cohort_id = $1 and t.archived_at is null and t.status in ('draft', 'published')
          and t.updated_at = t.created_at and (t.release_at at time zone $2)::date >= $3::date
          and (t.template_key ~ '^track-week-[1-5]-practice$'
            or (t.template_key ~ '^week-[1-5]-tuesday$' and t.kind = 'video' and t.resources = '[]'::jsonb))
          and not exists (select 1 from raynovation_learning_completions p where p.task_id = t.id)
          and not exists (select 1 from raynovation_learning_submissions s where s.task_id = t.id)
      `, [cohort.id, cohort.time_zone, cohort.today]);
      archived += retired.rowCount;
      // The older Digital Marketing starter moved Wednesday practice to Tuesday.
      // Put untouched practice on Friday, keeping its publication state.
      await client.query(`
        update raynovation_learning_tasks t
        set release_at = ((t.release_at at time zone $2) + interval '3 days') at time zone $2, updated_at = now()
        where t.cohort_id = $1 and t.template_key ~ '^week-[1-5]-wednesday$' and t.kind = 'practice'
          and extract(isodow from t.release_at at time zone $2) = 2
          and (t.release_at at time zone $2)::date >= $3::date
          and not exists (select 1 from raynovation_learning_completions p where p.task_id = t.id)
          and not exists (select 1 from raynovation_learning_submissions s where s.task_id = t.id)
      `, [cohort.id, cohort.time_zone, cohort.today]);
    }
    await client.query('commit');
    return { created, archived };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
