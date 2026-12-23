import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { getCalendarCohort, getCalendarCohortBySlug, getCohortSessions } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import { SessionForm } from '@/app/admin/(protected)/raynovation/calendar/CalendarForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit Track Class | Raynovation Trainer' };

export default async function TrainerSessionPage({ params, searchParams }) {
  const trainer = await requireTrainer();
  const { slug, sessionId } = await params;
  if (sessionId !== 'new' && !isCalendarId(sessionId)) notFound();
  const cohort = isCalendarId(slug) ? await getCalendarCohort(slug) : await getCalendarCohortBySlug(slug);
  if (!cohort || !trainer.trackKeys.includes(cohort.track_key)) notFound();
  if (cohort.slug !== slug) redirect('/trainer/calendar/' + cohort.slug + '/sessions/' + sessionId);
  const sessions = await getCohortSessions(cohort.id);
  const session = sessionId === 'new' ? null : sessions.find((item) => item.id === sessionId);
  if (sessionId !== 'new' && !session) notFound();
  const today = todayInTimeZone(cohort.time_zone);
  const requestedDate = (await searchParams)?.date;
  const initialDate = isDateOnly(requestedDate) && requestedDate >= '2000-01-01' && requestedDate <= '2100-12-31'
    ? requestedDate : today < cohort.start_date ? cohort.start_date : today;
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href={'/trainer/calendar/' + cohort.slug}>← {cohort.name}</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">{cohort.track_label} · CLASS EDITOR</p>
      <h1>{session ? 'Edit class' : 'Add a class'}</h1><p>Set the date, time and student join link.</p>
    </header>
    <section className="rl-panel"><SessionForm cohort={cohort} session={session} initialDate={initialDate} /></section>
  </main>;
}
