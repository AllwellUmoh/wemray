begin;

alter table raynovation_learning_tasks
  add column if not exists quiz_questions jsonb not null default '[]'::jsonb;
alter table raynovation_learning_tasks drop constraint if exists raynovation_learning_tasks_kind_check;
alter table raynovation_learning_tasks add constraint raynovation_learning_tasks_kind_check
  check (kind in ('video', 'practice', 'project', 'quiz', 'reading', 'collaboration'));

create table if not exists raynovation_learning_quiz_attempts (
  task_id bigint not null references raynovation_learning_tasks(id),
  student_user_id text not null references raynovation_students(user_id),
  answers jsonb not null,
  question_snapshot jsonb not null,
  score numeric(5,2) not null check (score between 0 and 100),
  submitted_at timestamptz not null default now(),
  primary key (task_id, student_user_id)
);

create table if not exists raynovation_class_attendance (
  session_id bigint not null references raynovation_calendar_sessions(id),
  student_user_id text not null references raynovation_students(user_id),
  joined_at timestamptz not null default now(),
  primary key (session_id, student_user_id)
);
create index if not exists raynovation_attendance_student_idx
  on raynovation_class_attendance(student_user_id, session_id);

create table if not exists raynovation_learning_certificates (
  id bigserial primary key,
  cohort_id bigint not null references raynovation_cohorts(id),
  student_user_id text not null references raynovation_students(user_id),
  reference text not null unique,
  recipient_name text not null,
  track_label text not null,
  attendance_percent numeric(5,2) not null,
  issued_by text not null,
  issued_at timestamptz not null default now(),
  unique (cohort_id, student_user_id)
);

commit;
