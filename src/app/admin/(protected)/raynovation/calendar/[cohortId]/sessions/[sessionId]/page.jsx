import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { getCalendarCohort, getCohortSessions } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import { SessionForm } from '../../../CalendarForms';

export const dynamic = 'force-dynamic';

export default async function SessionPage({ params, searchParams }) {
  await requireAdmin();
  const { cohortId, sessionId } = await params;
  if (!isCalendarId(cohortId) || (sessionId !== 'new' && !isCalendarId(sessionId))) notFound();
  const [cohort, sessions] = await Promise.all([getCalendarCohort(cohortId), getCohortSessions(cohortId)]);
  if (!cohort) notFound();
  const session = sessionId === 'new' ? null : sessions.find((item) => item.id === sessionId);
  if (sessionId !== 'new' && !session) notFound();
  const today = todayInTimeZone(cohort.time_zone);
  const requestedDate = (await searchParams)?.date;
  const initialDate = isDateOnly(requestedDate) && requestedDate >= '2000-01-01' && requestedDate <= '2100-12-31'
    ? requestedDate : today < cohort.start_date ? cohort.start_date : today;
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href={'/admin/raynovation/calendar/' + cohortId}>← {cohort.name}</Link>
      <header className="rl-admin-heading"><span className="rl-kicker">Class editor</span>
        <h1>{session ? 'Edit class' : 'Add a class'}</h1>
        <p>Set the class details and the link students will use to join.</p>
      </header>
      <section className="rl-panel">
        <SessionForm cohort={cohort} session={session} initialDate={initialDate} />
      </section>
    </div>
  );
}
