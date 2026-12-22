begin;

create table if not exists raynovation_track_switch_settings (
  id smallint primary key check (id = 1),
  is_open boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into raynovation_track_switch_settings (id, is_open)
values (1, false) on conflict (id) do nothing;

create table if not exists raynovation_track_switch_history (
  student_user_id text primary key references raynovation_students (user_id) on delete cascade,
  application_id bigint not null,
  from_track_key text not null references raynovation_tracks (key),
  to_track_key text not null references raynovation_tracks (key),
  switched_at timestamptz not null default now(),
  check (from_track_key <> to_track_key)
);

commit;
