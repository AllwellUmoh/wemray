import { query } from '@/lib/db';
import { DEFAULT_RAYNOVATION_COMMUNITY_URL, normalizeRaynovationCommunityUrl } from './site-url';

export async function getRaynovationCommunityUrl() {
  try {
    const result = await query('select invite_url from raynovation_community_settings where id = 1');
    return normalizeRaynovationCommunityUrl(result.rows[0]?.invite_url) || DEFAULT_RAYNOVATION_COMMUNITY_URL;
  } catch (error) {
    if (error.code !== '42P01') throw error;
    return DEFAULT_RAYNOVATION_COMMUNITY_URL;
  }
}
