begin;

alter table raynovation_cohorts add column if not exists slug text;

with normalized as (
  select id,
    regexp_replace(lower(track_key || '-' || to_char(start_date, 'YYYY-MM-DD')), '[^a-z0-9]+', '-', 'g') as base_slug
  from raynovation_cohorts
  where slug is null or trim(slug) = ''
), ranked as (
  select id, base_slug, row_number() over (partition by base_slug order by id) as position
  from normalized
)
update raynovation_cohorts c
set slug = case when r.position = 1 then r.base_slug else r.base_slug || '-' || r.position::text end
from ranked r
where c.id = r.id;

alter table raynovation_cohorts alter column slug set not null;
create unique index if not exists raynovation_cohorts_slug_idx on raynovation_cohorts(slug);

commit;
