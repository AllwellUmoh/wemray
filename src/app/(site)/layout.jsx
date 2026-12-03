import SiteShell from '../../components/site/SiteShell';
import { listCoursesForAssistant, listTracks } from '../../lib/academy/courses';
import { getSiteNavigationAccount } from '../../lib/site-navigation';

export default async function SiteLayout({ children }) {
  const account = await getSiteNavigationAccount();

  // The assistant needs a compact copy of the catalogue. If the academy
  // tables are not present yet, the shell still renders with an empty set.
  let academyCourses = [];
  let academyTracks = [];

  try {
    [academyCourses, academyTracks] = await Promise.all([
      listCoursesForAssistant(),
      listTracks(),
    ]);
  } catch (error) {
    console.error('Site layout could not load the academy catalogue', error);
  }

  return (
    <SiteShell account={account} academyCourses={academyCourses} academyTracks={academyTracks}>
      {children}
    </SiteShell>
  );
}
