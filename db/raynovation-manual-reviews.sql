begin;

alter table raynovation_learning_submissions
  add column if not exists reviewer_user_id text references "user"(id) on delete set null,
  add column if not exists reviewer_name text,
  add column if not exists review_draft text,
  add column if not exists draft_by text;

alter table raynovation_learning_completions
  add column if not exists reviewer_name text,
  add column if not exists review_draft text,
  add column if not exists draft_by text;

-- Historical quiz scores stay in the attempt archive. New attempts capture answers only.
alter table raynovation_learning_quiz_attempts alter column score drop not null;

-- Apply the same cutoffs to manually edited tasks, seeded lessons and shifted calendars.
create or replace function raynovation_task_deadline(opens timestamptz, requested timestamptz)
returns timestamptz language sql stable as $$
  select case extract(isodow from d)
    when 2 then (d + 2)::timestamp at time zone 'Africa/Lagos'
    when 5 then least(case when requested > opens then requested end,
                      (d + 2)::timestamp at time zone 'Africa/Lagos')
    else coalesce(case when requested > opens then requested end,
                  (d + 1)::timestamp at time zone 'Africa/Lagos')
  end from (select (opens at time zone 'Africa/Lagos')::date as d) dates
$$;

create or replace function raynovation_set_deadline() returns trigger language plpgsql as $$
begin
  new.due_at := raynovation_task_deadline(new.release_at, new.due_at);
  return new;
end;
$$;

drop trigger if exists raynovation_enforce_deadline on raynovation_learning_tasks;
create trigger raynovation_enforce_deadline before insert or update of release_at, due_at
  on raynovation_learning_tasks for each row execute function raynovation_set_deadline();

update raynovation_learning_tasks set due_at = raynovation_task_deadline(release_at, due_at)
where due_at is distinct from raynovation_task_deadline(release_at, due_at);
alter table raynovation_learning_tasks alter column due_at set not null;

-- Earlier starter sets could omit the response mode. Keep existing learner work intact.
update raynovation_learning_tasks t set submission_mode = 'submit'
where template_key ~ '^weekly-week-[1-5]-friday-task$' and submission_mode = 'complete'
  and updated_at = created_at and due_at > now()
  and not exists (select 1 from raynovation_learning_completions p where p.task_id = t.id)
  and not exists (select 1 from raynovation_learning_submissions s where s.task_id = t.id);

commit;
