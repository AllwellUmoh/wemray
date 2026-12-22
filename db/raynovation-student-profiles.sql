begin;

create table if not exists raynovation_student_profiles (
  student_user_id text primary key references raynovation_students (user_id) on delete cascade,
  display_name text not null default '',
  certificate_name text not null default '',
  phone text not null default '',
  whatsapp_number text not null default '',
  bio text not null default '',
  learning_goal text not null default '',
  profile_image_type text,
  profile_image_data bytea,
  updated_at timestamptz not null default now(),
  check (
    (profile_image_type is null and profile_image_data is null)
    or (profile_image_type in ('image/jpeg', 'image/png', 'image/webp') and profile_image_data is not null)
  )
);

commit;
