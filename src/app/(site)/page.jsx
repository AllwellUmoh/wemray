import HomeSections from '../../components/home/sections';

import { HomeEffects } from '../../components/site/PageEffects';
import JsonLd from '../../components/seo/JsonLd';
import { absoluteUrl, buildMetadata, webPageSchema } from '../../lib/seo';

export const dynamic = 'force-static';
export const revalidate = 3600;

const title = 'Wemray Technology | Digital Agency in Port Harcourt';
const description =
  'Wemray Technology is a digital agency in Port Harcourt, Nigeria, building brands, websites, software, AI and automation for businesses in Nigeria and beyond.';

export const metadata = buildMetadata({
  title,
  description,
  keywords:
    'Wemray Technology, Wemray Nigeria, digital agency Port Harcourt, software development company Nigeria, web design Nigeria, branding agency Port Harcourt, AI automation Nigeria',
  path: '/',
});

export default function HomePage() {
  return (
    <>
      <HomeEffects />
      <HomeSections />
      <JsonLd
        data={webPageSchema({
          url: absoluteUrl('/'),
          title,
          description,
        })}
      />
    </>
  );
}
