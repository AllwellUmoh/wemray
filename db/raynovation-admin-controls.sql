-- Add scholarship revocation tracking and internet access responses.
-- Run after db/raynovation-applications.sql and db/admin-invitations.sql.

begin;

alter table raynovation_applications
  add column if not exists has_internet_access boolean not null default false,
  add column if not exists revocation_email_sent_at timestamptz,
  add column if not exists revocation_email_claimed_at timestamptz;

alter table raynovation_applications
  drop constraint if exists raynovation_applications_status_check;

alter table raynovation_applications
  add constraint raynovation_applications_status_check
  check (status in ('submitted', 'reviewing', 'accepted', 'selected', 'not_selected', 'revoked', 'deleted'));

update admin_invitations
set revoked_at = now()
where accepted_at is null
  and revoked_at is null
  and lower(invited_by_email) <> 'wemraytechnology@gmail.com';

commit;
