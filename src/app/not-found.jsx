import SiteShell from '../components/site/SiteShell';
import NotFoundContent from '../components/site/NotFoundContent';
import { getSiteNavigationAccount } from '../lib/site-navigation';

export const metadata = {
  title: 'Page Not Found | Wemray Technology',
  description:
    'The page you are looking for could not be found. Explore Wemray Technology services, portfolio, Ray Academy and contact pages.',
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const account = await getSiteNavigationAccount();

  return (
    <SiteShell account={account}>
      <NotFoundContent />
    </SiteShell>
  );
}
