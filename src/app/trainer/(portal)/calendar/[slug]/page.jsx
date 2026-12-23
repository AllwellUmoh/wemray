import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { getCalendarCohort, getCalendarCohortBySlug, getCohortSessions } from '@/lib/raynovation/learning-calendar-data';
import { listAdminLearningTasks } from '@/lib/raynovation/learning-tasks-data';
import { formatCalendarDate, isCalendarId, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import { CohortSettingsForm, SeriesForm } from '@/app/admin/(protected)/raynovation/calendar/CalendarForms';
import AdminCalendarBoard from '@/app/admin/(protected)/raynovation/calendar/AdminCalendarBoard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit Track Calendar | Raynovation Trainer' };

const notices = { created: 'Draft calendar and classes created.', updated: 'Calendar settings saved.', session: 'Class saved.', series: 'Future class times updated.' };

export default async function TrainerCohortPage({ params, searchParams }) {
  const trainer = await requireTrainer();
  const { slug } = await params;
  const cohort = isCalendarId(slug) ? await getCalendarCohort(slug) : await getCalendarCohortBySlug(slug);
  if (!cohort || !trainer.trackKeys.includes(cohort.track_key)) notFound();
  if (cohort.slug !== slug) redirect('/trainer/calendar/' + cohort.slug);
  const [sessions, tasks, search] = await Promise.all([
    getCohortSessions(cohort.id), listAdminLearningTasks({ cohortId: cohort.id }), searchParams,
  ]);
  const groups = new Map();
  for (const session of sessions) {
    const month = session.session_date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(session);
  }
  const affected = sessions.filter((session) => session.future && session.generated && !session.edited && session.status === 'scheduled');
  const base = '/trainer/calendar/' + cohort.slug;
  const today = todayInTimeZone(cohort.time_zone);
  const initialDate = cohort.start_date > today ? cohort.start_date : today;
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href="/trainer/calendar">← All calendars</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">{cohort.track_label}</p>
      <h1>{cohort.name}</h1><p>{cohort.duration_weeks} weeks · {cohort.time_zone} · <span className={'rl-pill rl-' + cohort.status}>{cohort.status}</span></p>
    </header>
    {notices[search?.notice] ? <p className="rl-success" role="status">{notices[search.notice]}</p> : null}
    <div className="rl-form-actions"><Link className="rl-outline-button" href={'/trainer/students?track=' + cohort.track_key}>View students on this track</Link></div>
    <section className="rl-panel"><h2>Calendar settings</h2><CohortSettingsForm key={cohort.name + cohort.status} cohort={cohort} /></section>
    <section className="rl-panel"><h2>Adjust class times</h2>
      <p className="rl-muted">Update future generated classes together. Individually edited and cancelled classes stay unchanged.</p>
      <SeriesForm key={cohort.monday_time + cohort.thursday_time + cohort.duration_minutes} cohort={cohort} affected={affected} />
    </section>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Classes and activities</h2><p className="rl-muted">Select any class to edit its date, start time, length or join link. Select a date to add a new class or learning activity.</p></div>
        <Link className="rl-button" href={base + '/sessions/new'}>Add class</Link>
      </div>
      <AdminCalendarBoard cohortId={cohort.id} cohortSlug={cohort.slug} sessions={sessions}
        activities={tasks.map(({ id, title, kind, calendar_date, status }) => ({ id, title, kind, calendar_date, status }))}
        initialDate={initialDate} timeZone={cohort.time_zone} calendarPath="/trainer/calendar" tasksPath="/trainer/tasks" />
      <details className="rl-month-group"><summary>All classes by month</summary><div className="rl-list">
        {groups.size ? [...groups.entries()].map(([month, items], index) => <details className="rl-month-group" key={month} open={index === 0}>
          <summary>{formatCalendarDate(month + '-01', { month: 'long', year: 'numeric' })} <small>({items.length} classes)</small></summary>
          <div className="rl-list">{items.map((session) => <Link className="rl-list-link" href={base + '/sessions/' + session.id} key={session.id}>
            <span><strong>{session.title}</strong><small>{formatCalendarDate(session.session_date, { weekday: 'short', day: 'numeric', month: 'short' })} · {session.start_time} · {session.duration_minutes} min</small></span>
            <span className={'rl-pill rl-' + session.status}>{session.status}</span>
          </Link>)}</div>
        </details>) : <p className="rl-muted">No classes are scheduled yet.</p>}
      </div></details>
    </section>
  </main>;
}
