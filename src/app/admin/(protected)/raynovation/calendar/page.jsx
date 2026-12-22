import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { listRaynovationTracks } from '@/lib/raynovation/tracks';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { formatCalendarDate } from '@/lib/raynovation/learning-calendar';
import { CohortCreateForm } from './CalendarForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Raynovation Calendar | Wemray Admin' };

export default async function CalendarAdminPage() {
  await requireAdmin();
  let cohorts;
  try {
    cohorts = await listCalendarCohorts();
  } catch (error) {
    if (error.code !== '42P01') throw error;
    return <div className="rl-admin-page"><h1>Raynovation calendar</h1><p className="rl-notice">Calendar setup is pending. Apply the Raynovation learning calendar migration before creating a cohort.</p></div>;
  }
  const tracks = await listRaynovationTracks();
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href="/admin/raynovation">← Raynovation workspace</Link>
      <header className="rl-admin-heading">
        <span className="rl-kicker"><CalendarDays size={15} aria-hidden="true" /> Learning schedule</span>
        <h1>Calendar and cohorts</h1>
        <p>Create a track calendar, preview its classes and publish it to students on that track.</p>
      </header>
      <section className="rl-panel">
        <h2>Create a cohort</h2>
        <p className="rl-muted">The default schedule has two two-hour classes each week, on Mondays and Thursdays.</p>
        {tracks.length ? <CohortCreateForm tracks={tracks} /> : <p className="rl-notice">Add an active Raynovation track before creating a cohort.</p>}
      </section>
      <section className="rl-panel">
        <h2>Existing cohorts</h2>
        {cohorts.length ? <div className="rl-list">
          {cohorts.map((cohort) => (
            <Link className="rl-list-link" key={cohort.id} href={'/admin/raynovation/calendar/' + cohort.slug}>
              <span><strong>{cohort.name}</strong><small>{cohort.track_label} · Starts {formatCalendarDate(cohort.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
              <span className="rl-list-meta"><i className={'rl-pill rl-' + cohort.status}>{cohort.status}</i><small>{cohort.student_count} students · {cohort.session_count} classes</small></span>
            </Link>
          ))}
        </div> : <p className="rl-muted">No cohorts yet. Create your first draft above.</p>}
      </section>
    </div>
  );
}
