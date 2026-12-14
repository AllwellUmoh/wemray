-- Raynovation database-backed assessment and one-attempt enforcement.
-- Run after db/raynovation.student-portal.sql.

begin;

create table if not exists raynovation_quizzes (
  id bigserial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text not null default '',
  duration_seconds integer not null check (duration_seconds between 60 and 7200),
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  version integer not null default 1 check (version > 0),
  published_at timestamptz,
  closed_at timestamptz,
  opens_at timestamptz,
  closes_at timestamptz,
  created_by text references "user" (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint raynovation_quizzes_schedule_check
    check (opens_at is null or closes_at is null or closes_at > opens_at)
);

create table if not exists raynovation_quiz_questions (
  id bigserial primary key,
  quiz_id bigint not null references raynovation_quizzes (id) on delete cascade,
  question_number integer not null check (question_number between 1 and 200),
  subject text not null check (subject in ('computer', 'maths', 'english', 'problem_solving')),
  question_type text not null check (question_type in ('single_choice', 'true_false', 'multi_select', 'short_answer')),
  prompt text not null check (length(trim(prompt)) between 5 and 1000),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  correct_answer jsonb not null,
  points integer not null default 1 check (points between 1 and 10),
  created_at timestamptz not null default now(),
  unique (quiz_id, question_number),
  unique (id, quiz_id)
);

create table if not exists raynovation_quiz_attempts (
  id text primary key,
  quiz_id bigint not null references raynovation_quizzes (id) on delete restrict,
  student_user_id text not null references raynovation_students (user_id) on delete cascade,
  quiz_version integer not null check (quiz_version > 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'expired')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  score integer check (score is null or score >= 0),
  possible_score integer not null check (possible_score > 0),
  created_at timestamptz not null default now(),
  unique (quiz_id, student_user_id),
  unique (id, quiz_id)
);

create table if not exists raynovation_quiz_responses (
  attempt_id text not null,
  quiz_id bigint not null,
  question_id bigint not null,
  answer jsonb not null,
  is_correct boolean,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  answered_at timestamptz not null default now(),
  primary key (attempt_id, question_id),
  foreign key (attempt_id, quiz_id)
    references raynovation_quiz_attempts (id, quiz_id) on delete cascade,
  foreign key (question_id, quiz_id)
    references raynovation_quiz_questions (id, quiz_id) on delete cascade
);

create table if not exists raynovation_quiz_audit_events (
  id bigserial primary key,
  quiz_id bigint not null references raynovation_quizzes (id) on delete cascade,
  quiz_version integer not null check (quiz_version > 0),
  actor_user_id text references "user" (id) on delete set null,
  event_type text not null check (event_type in ('quiz_created', 'question_set_replaced', 'quiz_published', 'quiz_scheduled', 'quiz_closed')),
  event_data jsonb not null default '{}'::jsonb check (jsonb_typeof(event_data) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists raynovation_quiz_questions_order_idx
  on raynovation_quiz_questions (quiz_id, question_number);

create index if not exists raynovation_quiz_attempts_student_idx
  on raynovation_quiz_attempts (student_user_id, created_at desc);

create index if not exists raynovation_quiz_attempts_expiry_idx
  on raynovation_quiz_attempts (expires_at)
  where status = 'in_progress';

create index if not exists raynovation_quiz_responses_attempt_idx
  on raynovation_quiz_responses (attempt_id, question_id);

create index if not exists raynovation_quiz_audit_events_recent_idx
  on raynovation_quiz_audit_events (quiz_id, created_at desc);

commit;
