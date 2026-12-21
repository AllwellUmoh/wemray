-- The editable WhatsApp invite for the Raynovation program.
begin;

create table if not exists raynovation_community_settings (
  id integer primary key check (id = 1),
  invite_url text not null,
  updated_at timestamptz not null default now()
);

insert into raynovation_community_settings (id, invite_url)
values (1, 'https://chat.whatsapp.com/Dam6IqtEixW2lS1zZK9NnN?s=cl&p=i&iam=2')
on conflict (id) do nothing;

commit;
