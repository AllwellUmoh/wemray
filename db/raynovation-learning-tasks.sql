-- Phase 2: learning activities, project submissions and reviews.
begin;

create table if not exists raynovation_learning_tasks (
  id bigserial primary key,
  cohort_id bigint not null references raynovation_cohorts(id),
  kind text not null check (kind in ('video', 'practice', 'project')),
  title text not null,
  instructions text not null default '',
  resources jsonb not null default '[]'::jsonb,
  suggested_minutes integer check (suggested_minutes between 1 and 480),
  text_alternative text not null default '',
  submission_mode text not null default 'complete' check (submission_mode in ('complete', 'submit')),
  graded boolean not null default false,
  rubric jsonb not null default '[]'::jsonb,
  release_at timestamptz not null,
  due_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled')),
  template_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_at is null or due_at >= release_at),
  check (not graded or submission_mode = 'submit'),
  unique (cohort_id, template_key)
);
create index if not exists raynovation_learning_tasks_cohort_idx
  on raynovation_learning_tasks(cohort_id, release_at);

create table if not exists raynovation_learning_completions (
  task_id bigint not null references raynovation_learning_tasks(id),
  student_user_id text not null references raynovation_students(user_id),
  reflection text not null default '',
  completed_at timestamptz not null default now(),
  primary key (task_id, student_user_id)
);

create table if not exists raynovation_learning_submissions (
  id bigserial primary key,
  task_id bigint not null references raynovation_learning_tasks(id),
  student_user_id text not null references raynovation_students(user_id),
  version integer not null check (version > 0),
  response_text text not null default '',
  response_url text not null default '',
  task_snapshot jsonb not null,
  submitted_at timestamptz not null default now(),
  review_state text not null default 'submitted' check (review_state in ('submitted', 'returned', 'reviewed')),
  feedback text not null default '',
  score numeric(5,2) check (score between 0 and 100),
  criterion_scores jsonb not null default '[]'::jsonb,
  reviewed_at timestamptz,
  revised_due_at timestamptz,
  unique (task_id, student_user_id, version)
);
create index if not exists raynovation_learning_submissions_task_idx
  on raynovation_learning_submissions(task_id, student_user_id, version desc);
commit;
