-- Persist student confirmation that they joined the Raynovation WhatsApp community.

begin;

alter table raynovation_students
  add column if not exists community_joined_at timestamptz;

commit;
