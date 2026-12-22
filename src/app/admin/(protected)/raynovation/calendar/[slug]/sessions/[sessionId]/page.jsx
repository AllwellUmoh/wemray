import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { getCalendarCohort, getCalendarCohortBySlug, getCohortSessions } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import { SessionForm } from '../../../CalendarForms';

export const dynamic = 'force-dynamic';

export default async function SessionPage({ params, searchParams }) {
  await requireAdmin();
  const { slug, sessionId } = await params;
  if (sessionId !== 'new' && !isCalendarId(sessionId)) notFound();
  const cohort = isCalendarId(slug) ? await getCalendarCohort(slug) : await getCalendarCohortBySlug(slug);
  if (!cohort) notFound();
  if (cohort.slug !== slug) redirect('/admin/raynovation/calendar/' + cohort.slug + '/sessions/' + sessionId);
  const sessions = await getCohortSessions(cohort.id);
  const session = sessionId === 'new' ? null : sessions.find((item) => item.id === sessionId);
  if (sessionId !== 'new' && !session) notFound();
  const today = todayInTimeZone(cohort.time_zone);
  const requestedDate = (await searchParams)?.date;
  const initialDate = isDateOnly(requestedDate) && requestedDate >= '2000-01-01' && requestedDate <= '2100-12-31'
    ? requestedDate : today < cohort.start_date ? cohort.start_date : today;
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href={'/admin/raynovation/calendar/' + cohort.slug}>← {cohort.name}</Link>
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
