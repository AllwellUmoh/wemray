-- Invitation-only admin onboarding. Run after db/auth.sql.

begin;

create table if not exists admin_users (
  user_id text primary key references "user" (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  invited_by_email text,
  created_at timestamptz not null default now()
);

create table if not exists admin_invitations (
  email text primary key check (email = lower(email)),
  token_hash char(64) not null unique,
  invited_by_email text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz
);

create index if not exists admin_invitations_pending_expiry_idx
  on admin_invitations (expires_at)
  where accepted_at is null and revoked_at is null;

-- Preserve access for the two bootstrap accounts already provisioned by the app.
insert into admin_users (user_id, email, invited_by_email)
select id, lower(email), null
from "user"
where lower(email) in ('wemraytechnology@gmail.com', 'emmanuella@wemray.com')
on conflict (email) do nothing;

commit;
