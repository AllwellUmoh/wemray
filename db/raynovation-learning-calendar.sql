-- Phase 1: Raynovation cohorts and class calendars.
begin;

create table if not exists raynovation_cohorts (
  id bigserial primary key,
  track_key text not null references raynovation_tracks(key) on update cascade,
  name text not null,
  start_date date not null,
  duration_weeks integer not null check (duration_weeks between 1 and 52),
  time_zone text not null,
  monday_time time not null,
  thursday_time time not null,
  duration_minutes integer not null default 120 check (duration_minutes between 15 and 720),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists raynovation_cohort_memberships (
  id bigserial primary key,
  cohort_id bigint not null references raynovation_cohorts(id),
  student_user_id text not null references raynovation_students(user_id),
  joined_at timestamptz not null default now(),
  ended_at timestamptz
);

create unique index if not exists raynovation_one_active_cohort_idx
  on raynovation_cohort_memberships(student_user_id) where ended_at is null;
create index if not exists raynovation_cohort_members_idx
  on raynovation_cohort_memberships(cohort_id) where ended_at is null;

create table if not exists raynovation_calendar_sessions (
  id bigserial primary key,
  cohort_id bigint not null references raynovation_cohorts(id),
  title text not null,
  description text not null default '',
  facilitator text not null default '',
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 15 and 720),
  join_url text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  generated boolean not null default false,
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists raynovation_calendar_cohort_start_idx
  on raynovation_calendar_sessions(cohort_id, starts_at);

commit;
