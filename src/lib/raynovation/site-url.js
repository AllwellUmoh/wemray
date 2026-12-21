export const RAYNOVATION_HOST = 'raynovation.wemray.com';
export const RAYNOVATION_ORIGIN = `https://${RAYNOVATION_HOST}`;
export const DEFAULT_RAYNOVATION_COMMUNITY_URL = 'https://chat.whatsapp.com/Dam6IqtEixW2lS1zZK9NnN?s=cl&p=i&iam=2';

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

export function normalizeRaynovationCommunityUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol === 'https:' && url.hostname === 'chat.whatsapp.com' && url.pathname.length > 1) {
      return url.toString();
    }
  } catch {
    // An invite must be a complete WhatsApp group URL.
  }
  return null;
}
