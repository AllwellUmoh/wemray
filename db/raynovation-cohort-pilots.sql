-- Phase 3: controlled, one-week releases for draft cohorts.
begin;
alter table raynovation_calendar_sessions
  add column if not exists previous_starts_at timestamptz,
  add column if not exists rescheduled_at timestamptz;

create table if not exists raynovation_cohort_pilots (
  cohort_id bigint primary key references raynovation_cohorts(id),
  week_number integer not null check (week_number between 1 and 52),
  status text not null check (status in ('active', 'completed', 'cancelled')),
  checklist jsonb not null default '{}'::jsonb,
  notes text not null default '',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  updated_at timestamptz not null default now()
);
commit;
