import { headers } from 'next/headers';
import { SITE } from '../lib/seo';

export const dynamic = 'force-dynamic';

export default async function robots() {
  const host = (await headers()).get('host')?.split(':')[0].toLowerCase();
  const raynovationHost = 'ranovation.wemray.com';
  const isRaynovationHost = host === raynovationHost;
  const publicOrigin = isRaynovationHost
    ? `https://${raynovationHost}`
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
