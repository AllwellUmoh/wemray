-- Student sign-in and password resets for Raynovation 1.0.
-- Run after db/auth.sql and db/raynovation-applications.sql.

begin;

create table if not exists raynovation_students (
  user_id text primary key references "user" (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  must_change_password boolean not null default true,
  community_joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists raynovation_student_password_resets (
  token_hash char(64) primary key,
  student_user_id text not null references raynovation_students (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists raynovation_student_password_resets_user_created_idx
  on raynovation_student_password_resets (student_user_id, created_at desc);

create index if not exists raynovation_student_password_resets_expiry_idx
  on raynovation_student_password_resets (expires_at)
  where used_at is null;

commit;
