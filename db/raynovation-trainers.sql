-- Track-scoped trainer accounts, invitations and completion reviews.
begin;

alter table admin_invitations
  add column if not exists access_type text not null default 'admin',
  add column if not exists track_key text references raynovation_tracks(key) on update cascade on delete restrict;

alter table admin_invitations drop constraint if exists admin_invitations_access_type_check;
alter table admin_invitations add constraint admin_invitations_access_type_check
  check (access_type in ('admin', 'trainer'));

create table if not exists raynovation_trainers (
  user_id text primary key references "user"(id) on delete cascade,
  email text not null unique check (email = lower(email)),
  invited_by_email text not null,
  created_at timestamptz not null default now()
);

create table if not exists raynovation_trainer_tracks (
  trainer_user_id text not null references raynovation_trainers(user_id) on delete cascade,
  track_key text not null references raynovation_tracks(key) on update cascade on delete restrict,
  created_at timestamptz not null default now(),
  primary key (trainer_user_id, track_key)
);
create index if not exists raynovation_trainer_tracks_track_idx
  on raynovation_trainer_tracks(track_key, trainer_user_id);

alter table raynovation_learning_completions
  add column if not exists review_state text not null default 'pending',
  add column if not exists score numeric(5,2),
  add column if not exists feedback text not null default '',
  add column if not exists reviewer_user_id text references "user"(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table raynovation_learning_completions drop constraint if exists raynovation_learning_completions_review_state_check;
alter table raynovation_learning_completions add constraint raynovation_learning_completions_review_state_check
  check (review_state in ('pending', 'reviewed'));
alter table raynovation_learning_completions drop constraint if exists raynovation_learning_completions_score_check;
alter table raynovation_learning_completions add constraint raynovation_learning_completions_score_check
  check (score is null or score between 0 and 100);

create index if not exists raynovation_learning_completions_review_idx
  on raynovation_learning_completions(review_state, task_id, completed_at desc);

commit;
