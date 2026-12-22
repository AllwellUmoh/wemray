begin;

alter table raynovation_learning_tasks add column if not exists archived_at timestamptz;
alter table raynovation_learning_tasks drop constraint if exists raynovation_learning_tasks_kind_check;
alter table raynovation_learning_tasks add constraint raynovation_learning_tasks_kind_check
  check (kind in ('video', 'practice', 'project', 'quiz', 'reading', 'collaboration'));

create table if not exists raynovation_calendar_updates (
  cohort_id bigint not null references raynovation_cohorts(id),
  version text not null,
  applied_at timestamptz not null default now(),
  primary key (cohort_id, version)
);

create table if not exists raynovation_collaboration_groups (
  id bigserial primary key,
  task_id bigint not null references raynovation_learning_tasks(id),
  group_number integer not null,
  created_at timestamptz not null default now(),
  unique (task_id, group_number),
  unique (id, task_id)
);
create table if not exists raynovation_collaboration_members (
  group_id bigint not null,
  task_id bigint not null,
  student_user_id text not null references raynovation_students(user_id),
  primary key (task_id, student_user_id),
  foreign key (group_id, task_id) references raynovation_collaboration_groups(id, task_id)
);
create index if not exists raynovation_collaboration_group_members_idx
  on raynovation_collaboration_members(group_id);

commit;
