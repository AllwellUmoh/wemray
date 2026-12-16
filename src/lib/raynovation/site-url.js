export const RAYNOVATION_HOST = 'raynovation.wemray.com';
export const LEGACY_RAYNOVATION_HOST = 'ranovation.wemray.com';
export const RAYNOVATION_ORIGIN = `https://${RAYNOVATION_HOST}`;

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
