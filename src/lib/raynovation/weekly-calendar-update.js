import { weeklyMaterials } from './weekly-materials.js';

export async function insertWeeklyMaterials(client, cohort, status = 'draft', fromDate = null) {
  const items = weeklyMaterials(cohort.track_key, cohort.start_date).filter((item) => !fromDate || item.date >= fromDate);
  if (!items.length || cohort.duration_weeks !== 6) return 0;
  const result = await client.query(`
    insert into raynovation_learning_tasks
      (cohort_id, template_key, kind, title, instructions, resources, submission_mode, release_at, due_at, status)
    select $1, x.key, x.kind, x.title, x.instructions, x.resources, coalesce(x."submissionMode", 'complete'),
      (x.date + time '09:00') at time zone $2,
      case when x."dueDate" is null then null else (x."dueDate" + time '00:00') at time zone $2 end, $3
    from jsonb_to_recordset($4::jsonb)
      as x(key text, kind text, title text, instructions text, resources jsonb, date date,
        "dueDate" date, "submissionMode" text)
    on conflict (cohort_id, template_key) do nothing returning id
  `, [cohort.id, 'Africa/Lagos', status, JSON.stringify(items)]);
  return result.rowCount;
}

export async function upgradeWeeklyCalendars(pool) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(781623905)');
    const cohorts = (await client.query(`
      select id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks, time_zone, status,
        to_char(now() at time zone 'Africa/Lagos', 'YYYY-MM-DD') as today
      from raynovation_cohorts where status in ('draft', 'published') and duration_weeks = 6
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
      created += await insertWeeklyMaterials(client, cohort, cohort.status, cohort.today);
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
      `, [cohort.id, 'Africa/Lagos', cohort.today]);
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
      `, [cohort.id, 'Africa/Lagos', cohort.today]);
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

export async function upgradeWeeklyFridayTasks(pool) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(781623906)');
    const cohorts = (await client.query(`
      select id::text, track_key, to_char(start_date, 'YYYY-MM-DD') as start_date, duration_weeks, time_zone, status,
        to_char(now() at time zone 'Africa/Lagos', 'YYYY-MM-DD') as today
      from raynovation_cohorts where status in ('draft', 'published') and duration_weeks = 6
        and track_key in ('web-design-development','graphics-product-design','ai-essential','digital-marketing')
      order by id
    `)).rows;
    let created = 0;
    let converted = 0;
    let archived = 0;
    for (const cohort of cohorts) {
      const claim = await client.query(`
        insert into raynovation_calendar_updates (cohort_id, version) values ($1, 'weekly-friday-submission-v1')
        on conflict do nothing returning cohort_id
      `, [cohort.id]);
      if (!claim.rowCount) continue;

      const items = weeklyMaterials(cohort.track_key, cohort.start_date)
        .filter((item) => item.submissionMode === 'submit');
      for (const item of items) {
        const oldKey = item.key.replace('-friday-task', '-reading');
        const old = (await client.query(`
          select id::text, status, archived_at from raynovation_learning_tasks
          where cohort_id = $1 and template_key = $2 for update
        `, [cohort.id, oldKey])).rows[0];
        if (!old || old.archived_at || old.status === 'cancelled') continue;

        const existingReplacement = await client.query(`
          select 1 from raynovation_learning_tasks where cohort_id = $1 and template_key = $2
        `, [cohort.id, item.key]);
        if (existingReplacement.rowCount) {
          await client.query(`update raynovation_learning_tasks
            set status = 'cancelled', archived_at = now(), updated_at = now() where id = $1`, [old.id]);
          archived += 1;
          continue;
        }

        const completed = await client.query(
          'select student_user_id from raynovation_learning_completions where task_id = $1', [old.id],
        );
        if (item.date < cohort.today && !completed.rowCount) {
          await client.query(`update raynovation_learning_tasks
            set status = 'cancelled', archived_at = now(), updated_at = now() where id = $1`, [old.id]);
          archived += 1;
          continue;
        }

        const dueDate = item.dueDate;
        await client.query(`
          update raynovation_learning_tasks set template_key = $2, kind = 'project', title = $3,
            instructions = $4, resources = '[]'::jsonb, submission_mode = 'submit', graded = false,
            rubric = '[]'::jsonb, release_at = ($5::date + time '09:00') at time zone $6,
            due_at = ($7::date + time '00:00') at time zone $6, updated_at = now()
          where id = $1
        `, [old.id, item.key, item.title, item.instructions, item.date, 'Africa/Lagos', dueDate]);

        if (completed.rowCount) {
          await client.query(`
            insert into raynovation_learning_submissions
              (task_id, student_user_id, version, response_text, response_url, task_snapshot,
                submitted_at, review_state, feedback, reviewed_at, revised_due_at)
            select t.id, p.student_user_id, 1, p.reflection, '',
              jsonb_build_object('title', t.title, 'instructions', t.instructions, 'resources', t.resources,
                'graded', false, 'rubric', '[]'::jsonb, 'dueAt', t.due_at),
              p.completed_at, 'reviewed', 'Completion credit carried forward from the previous Friday activity.',
              p.completed_at, t.due_at
            from raynovation_learning_completions p join raynovation_learning_tasks t on t.id = p.task_id
            where p.task_id = $1 on conflict (task_id, student_user_id, version) do nothing
          `, [old.id]);
          await client.query('delete from raynovation_learning_completions where task_id = $1', [old.id]);
        }
        converted += 1;
      }
      created += await insertWeeklyMaterials(client, cohort, cohort.status, cohort.today);
    }
    await client.query('commit');
    return { created, converted, archived };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
