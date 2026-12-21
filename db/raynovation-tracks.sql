-- Raynovation training tracks, kept independent of Wemray Academy.

begin;

create table if not exists raynovation_tracks (
  key text primary key check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists raynovation_tracks_label_unique_idx
  on raynovation_tracks (lower(label));

insert into raynovation_tracks (key, label, sort_order) values
  ('web-design-development', 'Web design and development', 1),
  ('graphics-product-design', 'Graphics & Product Design', 2),
  ('ai-essential', 'AI Essential', 3),
  ('digital-marketing', 'Digital Marketing', 4)
on conflict (key) do nothing;

-- Keep any earlier Academy track choices on existing applications as inactive
-- Raynovation tracks so the application history remains available.
insert into raynovation_tracks (key, label, sort_order, is_active)
select distinct on (a.track_key)
  a.track_key, coalesce(nullif(trim(a.track_label), ''), 'Legacy track') || ' (' || a.track_key || ')',
  100, false
from raynovation_applications a
where not exists (select 1 from raynovation_tracks t where t.key = a.track_key)
order by a.track_key, a.id
on conflict (key) do nothing;

alter table raynovation_applications
  drop constraint if exists raynovation_applications_track_key_fkey;

alter table raynovation_applications
  add constraint raynovation_applications_track_key_fkey
  foreign key (track_key) references raynovation_tracks (key)
  on update cascade on delete restrict;

commit;
