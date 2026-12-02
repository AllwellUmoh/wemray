-- Persistent academy image storage and public image paths.
-- Course and event uploads are served under /images/courses/ and /images/events/.
-- Their bytes stay in Postgres so uploads survive serverless deployments.

begin;

create table if not exists academy_course_images (
  course_id bigint primary key references academy_courses (id) on delete cascade,
  file_name text not null unique,
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_data bytea not null check (octet_length(file_data) <= 3145728),
  updated_at timestamptz not null default now()
);

update academy_courses
set image_url = replace(image_url, '/images/academy-course-', '/images/courses/academy-course-'),
    updated_at = now()
where image_url like '/images/academy-course-%';

update academy_events e
set flyer_url = '/images/events/uploads/event-' || e.id::text || '.' ||
  case f.content_type
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    when 'image/webp' then 'webp'
  end
from academy_event_flyers f
where f.event_id = e.id
  and e.flyer_url like '/api/events/flyers/%';

commit;
