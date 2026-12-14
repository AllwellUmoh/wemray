-- Schedule Raynovation quizzes to open and stop accepting new attempts.
-- Run after the Raynovation quiz schema has been applied.

begin;

alter table raynovation_quizzes
  add column if not exists opens_at timestamptz,
  add column if not exists closes_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'raynovation_quizzes'::regclass
      and conname = 'raynovation_quizzes_schedule_check'
  ) then
    alter table raynovation_quizzes
      add constraint raynovation_quizzes_schedule_check
      check (opens_at is null or closes_at is null or closes_at > opens_at);
  end if;
end $$;

alter table raynovation_quiz_audit_events
  drop constraint if exists raynovation_quiz_audit_events_event_type_check;

alter table raynovation_quiz_audit_events
  add constraint raynovation_quiz_audit_events_event_type_check
  check (event_type in (
    'quiz_created', 'question_set_replaced', 'quiz_published', 'quiz_scheduled', 'quiz_closed'
  ));

commit;
