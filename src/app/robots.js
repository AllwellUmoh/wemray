import { headers } from 'next/headers';
import { SITE } from '../lib/seo';
import { getRaynovationSiteOrigin, LEGACY_RAYNOVATION_HOST, RAYNOVATION_HOST } from '../lib/raynovation/site-url';

export const dynamic = 'force-dynamic';

export default async function robots() {
  const host = (await headers()).get('host')?.split(':')[0].toLowerCase();
  const isRaynovationHost = [RAYNOVATION_HOST, LEGACY_RAYNOVATION_HOST].includes(host);
  const publicOrigin = isRaynovationHost
    ? getRaynovationSiteOrigin()
    : SITE.url;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/'],
      },
    ],
    sitemap: `${publicOrigin}/sitemap.xml`,
    host: new URL(publicOrigin).host,
  };
}
