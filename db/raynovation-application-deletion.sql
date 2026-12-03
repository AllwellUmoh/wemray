-- Add the hidden application status used by admin soft deletion.
-- Run after db/raynovation-admin-controls.sql.

begin;

alter table raynovation_applications
  drop constraint if exists raynovation_applications_status_check;

alter table raynovation_applications
  add constraint raynovation_applications_status_check
  check (status in ('submitted', 'reviewing', 'accepted', 'selected', 'not_selected', 'revoked', 'deleted'));

comment on column raynovation_applications.status is
  'Application review state; deleted means hidden from normal views and retained until super-admin purge.';

commit;
