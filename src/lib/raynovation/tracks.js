import { query } from '@/lib/db';

export async function listRaynovationTracks({ includeInactive = false } = {}) {
  const result = await query(
    `select key, label, description, sort_order, is_active
     from raynovation_tracks
     where ($1::boolean or is_active = true)
     order by sort_order, lower(label), key`,
    [includeInactive],
  );
  return result.rows;
}
