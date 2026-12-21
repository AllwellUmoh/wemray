-- Raynovation automatic quiz decisions and admin scholarship overrides.
-- Apply after db/raynovation-applications.sql and db/raynovation-quizzes.sql.

begin;

alter table raynovation_applications
  add column if not exists scholarship_decision_source text,
  add column if not exists scholarship_decided_at timestamptz;

alter table raynovation_applications
  drop constraint if exists raynovation_applications_scholarship_decision_source_check;

alter table raynovation_applications
  add constraint raynovation_applications_scholarship_decision_source_check
  check (scholarship_decision_source is null or scholarship_decision_source in ('quiz_pass', 'quiz_fail', 'admin_override', 'admin_review'));

update raynovation_quizzes set duration_seconds = 1200 where duration_seconds <> 1200;

commit;
