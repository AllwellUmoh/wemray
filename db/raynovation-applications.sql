-- Raynovation 1.0 applications
-- Raynovation training tracks and 1.0 applications.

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

create table if not exists raynovation_applications (
  id bigserial primary key,
  reference text not null unique,
  first_name text not null,
  last_name text not null,
  email text not null,
  phone text not null,
  whatsapp_phone text not null,
  whatsapp_same_as_phone boolean not null default false,
  date_of_birth date not null,
  sex text not null check (sex in ('Female', 'Male', 'Prefer not to say')),
  has_disability boolean not null,
  address text not null,
  city text not null,
  state text not null,
  country text not null,
  occupation text not null,
  qualification text not null,
  work_experience text not null,
  computer_knowledge boolean not null,
  track_key text not null references raynovation_tracks (key) on update cascade on delete restrict,
  track_label text not null,
  has_laptop boolean not null,
  has_smartphone boolean not null,
  has_internet_access boolean not null default false,
  available_for_sessions boolean not null,
  has_guarantor boolean not null,
  motivation text not null,
  consent boolean not null check (consent),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'accepted', 'selected', 'not_selected', 'revoked', 'deleted')),
  scholarship_decision_source text check (scholarship_decision_source is null or scholarship_decision_source in ('quiz_pass', 'quiz_fail', 'admin_override', 'admin_review')),
  scholarship_decided_at timestamptz,
  ip_hash text not null,
  user_agent text not null default '',
  confirmation_sent_at timestamptz,
  notification_sent_at timestamptz,
  accepted_email_sent_at timestamptz,
  acceptance_email_claimed_at timestamptz,
  revocation_email_sent_at timestamptz,
  revocation_email_claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table raynovation_applications
  add column if not exists accepted_email_sent_at timestamptz,
  add column if not exists acceptance_email_claimed_at timestamptz,
  add column if not exists declined_email_sent_at timestamptz,
  add column if not exists decline_email_claimed_at timestamptz,
  add column if not exists revocation_email_sent_at timestamptz,
  add column if not exists revocation_email_claimed_at timestamptz,
  add column if not exists scholarship_decision_source text,
  add column if not exists scholarship_decided_at timestamptz,
  add column if not exists has_internet_access boolean not null default false;

alter table raynovation_applications
  drop constraint if exists raynovation_applications_scholarship_decision_source_check;

alter table raynovation_applications
  add constraint raynovation_applications_scholarship_decision_source_check
  check (scholarship_decision_source is null or scholarship_decision_source in ('quiz_pass', 'quiz_fail', 'admin_override', 'admin_review'));

alter table raynovation_applications
  drop constraint if exists raynovation_applications_status_check;

alter table raynovation_applications
  add constraint raynovation_applications_status_check
  check (status in ('submitted', 'reviewing', 'accepted', 'selected', 'not_selected', 'revoked', 'deleted'));

create index if not exists raynovation_applications_created_idx
  on raynovation_applications (created_at desc, id desc);

create index if not exists raynovation_applications_email_idx
  on raynovation_applications (lower(email));

create index if not exists raynovation_applications_ip_created_idx
  on raynovation_applications (ip_hash, created_at desc);

commit;
