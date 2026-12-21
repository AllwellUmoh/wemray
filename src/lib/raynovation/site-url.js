export const RAYNOVATION_HOST = 'raynovation.wemray.com';
export const RAYNOVATION_ORIGIN = `https://${RAYNOVATION_HOST}`;
export const DEFAULT_RAYNOVATION_COMMUNITY_URL = 'https://chat.whatsapp.com/H7UXKijy0cKFk5ju0qE5Da';

export function getRaynovationSiteOrigin() {
  const configured = process.env.RAYNOVATION_SITE_URL?.trim();
  if (!configured) return RAYNOVATION_ORIGIN;

  try {
    const url = new URL(configured);
    if (url.hostname === RAYNOVATION_HOST) return url.origin;
    if (process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
      return url.origin;
    }
  } catch {
    // Use the canonical Raynovation host when the environment value is invalid.
  }

  return RAYNOVATION_ORIGIN;
}

export function getRaynovationCommunityUrl() {
  const configured = process.env.RAYNOVATION_WHATSAPP_GROUP_URL?.trim();
  if (!configured) return DEFAULT_RAYNOVATION_COMMUNITY_URL;

  try {
    const url = new URL(configured);
    if (url.protocol === 'https:' && url.hostname === 'chat.whatsapp.com') return url.toString();
  } catch {
    // Use the supplied program link when the environment value is invalid.
  }

  return DEFAULT_RAYNOVATION_COMMUNITY_URL;
}
