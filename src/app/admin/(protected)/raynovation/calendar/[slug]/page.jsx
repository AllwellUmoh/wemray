import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { getCalendarCohort, getCalendarCohortBySlug, getCohortSessions } from '@/lib/raynovation/learning-calendar-data';
import { listAdminLearningTasks } from '@/lib/raynovation/learning-tasks-data';
import { formatCalendarDate, isCalendarId, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import { CohortSettingsForm, SeriesForm } from '../CalendarForms';
import AdminCalendarBoard from '../AdminCalendarBoard';
import CollaborationForm from '../CollaborationForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit Raynovation Cohort | Wemray Admin' };

const notices = {
  created: 'Draft cohort and classes created.',
  updated: 'Cohort settings saved.',
  session: 'Class saved.',
  series: 'Future class times updated.',
  assigned: 'Student assigned to this cohort.',
  removed: 'Student removed from this cohort.',
};

export default async function CohortPage({ params, searchParams }) {
  await requireAdmin();
  const { slug } = await params;
  const cohort = isCalendarId(slug) ? await getCalendarCohort(slug) : await getCalendarCohortBySlug(slug);
  if (!cohort) notFound();
  if (cohort.slug !== slug) redirect('/admin/raynovation/calendar/' + cohort.slug);
  const [sessions, tasks, search] = await Promise.all([
    getCohortSessions(cohort.id), listAdminLearningTasks({ cohortId: cohort.id }), searchParams,
  ]);
  const groups = new Map();
  for (const session of sessions) {
    const month = session.session_date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(session);
  }
  const affected = sessions.filter((s) => s.future && s.generated && !s.edited && s.status === 'scheduled');
  const base = '/admin/raynovation/calendar/' + cohort.slug;
  const today = todayInTimeZone(cohort.time_zone);
  const initialDate = cohort.start_date > today ? cohort.start_date : today;
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href="/admin/raynovation/calendar">← All cohorts</Link>
      <header className="rl-admin-heading">
        <span className="rl-kicker">{cohort.track_label}</span>
        <h1>{cohort.name}</h1>
        <p>{cohort.duration_weeks} weeks · {cohort.time_zone} · <span className={'rl-pill rl-' + cohort.status}>{cohort.status}</span></p>
      </header>
      {notices[search?.notice] ? <p className="rl-success" role="status">{notices[search.notice]}</p> : null}
      <div className="rl-form-actions"><Link className="rl-outline-button" href={'/admin/raynovation/pilot?cohort=' + cohort.id}>Open pilot and readiness checks</Link></div>
      <section className="rl-panel">
        <h2>Cohort settings</h2>
        <CohortSettingsForm key={cohort.name + cohort.status} cohort={cohort} />
      </section>
      <section className="rl-panel">
        <h2>Adjust class times</h2>
        <p className="rl-muted">Update the future generated classes together. Classes edited individually and cancelled classes stay unchanged.</p>
        <SeriesForm key={cohort.monday_time + cohort.thursday_time + cohort.duration_minutes} cohort={cohort} affected={affected} />
      </section>
      {cohort.status === 'published' && cohort.duration_weeks >= 6 ? <section className="rl-panel">
        <h2>Collaboration project · Weeks 4–6</h2>
        <p className="rl-muted">Create the shared project and automatically pair approved students on this track. An odd group of three stays together. Run pairing again for newly approved students.</p>
        <CollaborationForm cohortId={cohort.id} exists={tasks.some((task) => task.kind === 'collaboration')} />
      </section> : null}
      <section className="rl-panel">
        <div className="rl-panel-heading"><div><h2>Classes and activities</h2><p className="rl-muted">Open a class or activity to edit its details.</p></div>
          <Link className="rl-button" href={base + '/sessions/new'}>Add class</Link>
        </div>
        <AdminCalendarBoard cohortId={cohort.id} cohortSlug={cohort.slug} sessions={sessions}
          activities={tasks.map(({ id, title, kind, calendar_date, status }) => ({ id, title, kind, calendar_date, status }))}
          initialDate={initialDate} timeZone={cohort.time_zone} />
        <details className="rl-month-group">
          <summary>All classes by month</summary>
          <div className="rl-list">
        {groups.size ? [...groups.entries()].map(([month, items], index) => (
          <details className="rl-month-group" key={month} open={index === 0}>
            <summary>{formatCalendarDate(month + '-01', { month: 'long', year: 'numeric' })} <small>({items.length} classes)</small></summary>
            <div className="rl-list">
              {items.map((session) => (
                <Link className="rl-list-link" href={base + '/sessions/' + session.id} key={session.id}>
                  <span><strong>{session.title}</strong><small>{formatCalendarDate(session.session_date, { weekday: 'short', day: 'numeric', month: 'short' })} · {session.start_time} · {session.duration_minutes} min</small></span>
                  <span className={'rl-pill rl-' + session.status}>{session.status}</span>
                </Link>
              ))}
            </div>
          </details>
        )) : <p className="rl-muted">No classes in this cohort yet.</p>}
          </div>
        </details>
      </section>
      <section className="rl-panel">
        <h2>Student access</h2>
        <p className="rl-muted">Approved students see the published calendar for the track on their application automatically.</p>
        <Link className="rl-outline-button" href={'/admin/raynovation/progress?cohort=' + cohort.id}>View attendance and certificates</Link>
      </section>
    </div>
  );
}
