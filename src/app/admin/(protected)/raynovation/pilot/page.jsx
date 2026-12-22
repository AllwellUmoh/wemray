import Link from 'next/link';
import { FlaskConical } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { getCalendarCohort, listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { formatCalendarDate, formatCalendarTime, isCalendarId } from '@/lib/raynovation/learning-calendar';
import { getCohortPilot, getFullReleaseDraftCount, getFullReleaseMissingLinks, getPilotSnapshot } from '@/lib/raynovation/learning-pilot-data';
import { pilotWeekRange } from '@/lib/raynovation/learning-pilot';
import { CancelPilotForm, PilotReviewForm, StartPilotForm } from './PilotForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cohort Pilot | Wemray Admin' };

const notices = {
  started: 'Sample week is available to approved students on this track.',
  saved: 'Pilot review saved.',
  released: 'The full cohort schedule is now available.',
  cancelled: 'The cohort was returned to draft. Student work has been retained.',
};

export default async function PilotPage({ searchParams }) {
  await requireAdmin();
  const [cohorts, search] = await Promise.all([listCalendarCohorts(), searchParams]);
  const selected = cohorts.find((c) => c.id === search?.cohort)
    || cohorts.find((c) => c.status === 'draft') || cohorts[0];
  const cohort = selected && isCalendarId(selected.id) ? await getCalendarCohort(selected.id) : null;
  const pilot = cohort ? await getCohortPilot(cohort.id) : null;
  const requested = Number(search?.week);
  const week = pilot?.status === 'active' ? pilot.week_number
    : cohort && pilotWeekRange(cohort.start_date, requested, cohort.duration_weeks) ? requested : pilot?.week_number || 1;
  const [snapshot, missingLinks, drafts] = cohort ? await Promise.all([
    getPilotSnapshot(cohort, week), getFullReleaseMissingLinks(cohort.id), getFullReleaseDraftCount(cohort.id),
  ]) : [null, 0, 0];
  const canStart = cohort?.status === 'draft' && (!pilot || pilot.status === 'cancelled');
  return <div className="rl-admin-page">
    <Link className="rl-back" href="/admin/raynovation">← Raynovation workspace</Link>
    <header className="rl-admin-heading"><span className="rl-kicker"><FlaskConical size={15} aria-hidden="true" /> Phase 3</span>
      <h1>Cohort pilot</h1><p>Preview one week, test the student experience and record the review before releasing the full schedule.</p>
    </header>
    {notices[search?.notice] ? <p className="rl-success" role="status">{notices[search.notice]}</p> : null}
    <section className="rl-panel"><h2>Select a cohort</h2>
      {cohorts.length ? <form method="get" className="rl-task-filters">
        <label className="rl-field"><span>Cohort</span><select name="cohort" defaultValue={cohort?.id || ''}>
          {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.status}</option>)}
        </select></label>
        <label className="rl-field"><span>Week to preview</span><select name="week" defaultValue={week} disabled={pilot?.status === 'active'}>
          {Array.from({ length: cohort?.duration_weeks || 1 }, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}
        </select></label>
        <button className="rl-outline-button">View week</button>
      </form> : <><p className="rl-muted">Create a draft cohort in Calendar to begin.</p>
        <Link className="rl-button" href="/admin/raynovation/calendar">Open calendar</Link></>}
      {cohort ? <div className="rl-form-actions">
        <Link className="rl-outline-button" href={'/admin/raynovation/calendar/' + cohort.slug}>Edit cohort calendar</Link>
        <Link className="rl-outline-button" href={'/admin/raynovation/tasks?cohort=' + cohort.id}>Manage activities</Link>
      </div> : null}
    </section>
    {snapshot ? <>
      <section className="rl-panel"><h2>Week {week} preview</h2>
        <p className="rl-muted">{formatCalendarDate(snapshot.range.start)} · {cohort.time_zone} · {snapshot.studentCount} approved track students</p>
        <div className="rl-list">
          {snapshot.readiness.required.map((check) => <div className="rl-member-row" key={check.label}>
            <strong>{check.label}</strong><span className={'rl-pill ' + (check.ok ? 'rl-published' : 'rl-cancelled')}>{check.ok ? 'Ready' : 'Needs attention'}</span>
          </div>)}
        </div>
        {snapshot.readiness.warnings.map((warning) => <p className="rl-notice" key={warning}>{warning}</p>)}
      </section>
      <section className="rl-panel"><h2>Classes and activities</h2>
        {snapshot.sessions.length || snapshot.tasks.length ? <div className="rl-list">
          {snapshot.sessions.map((s) => <Link className="rl-list-link" key={'class-' + s.id}
            href={'/admin/raynovation/calendar/' + cohort.slug + '/sessions/' + s.id}>
            <span><strong>{s.title}</strong><small>{formatCalendarDate(s.session_date, { weekday: 'short', day: 'numeric', month: 'short' })} · {formatCalendarTime(s.start_time)} · {s.join_url ? 'Meeting link added' : 'No meeting link'}</small></span>
            <span className={'rl-pill rl-' + s.status}>{s.status}</span>
          </Link>)}
          {snapshot.tasks.map((t) => <Link className="rl-list-link" key={'task-' + t.id} href={'/admin/raynovation/tasks/' + t.id}>
            <span><strong>{t.title}</strong><small>{t.calendar_date} · {t.kind}</small></span>
            <span className={'rl-pill rl-' + t.status}>{t.status}</span>
          </Link>)}
        </div> : <p className="rl-muted">No classes or activities are scheduled for this week.</p>}
      </section>
      {pilot?.status === 'active' ? <section className="rl-panel"><h2>Active pilot review</h2>
        <p className="rl-muted">Only week {pilot.week_number} is visible to approved students on this track. Record each check after reviewing the experience.</p>
        <PilotReviewForm cohortId={cohort.id} pilot={pilot} missingLinks={missingLinks} drafts={drafts} />
        <details className="rl-month-group"><summary>Return pilot to draft</summary><CancelPilotForm cohortId={cohort.id} /></details>
      </section> : canStart ? <section className="rl-panel"><h2>Start sample-week pilot</h2>
        <p className="rl-muted">Only the selected week will be available to this cohort until the full schedule is released.</p>
        <StartPilotForm cohortId={cohort.id} week={week} ready={snapshot.readiness.ready} />
      </section> : <section className="rl-panel"><h2>{pilot?.status === 'completed' ? 'Pilot completed' : 'Pilot unavailable'}</h2>
        <p className="rl-muted">{pilot?.status === 'completed' ? 'The full schedule has been released.' : 'A pilot can start only from a draft cohort.'}</p>
        {pilot?.notes ? <p className="rl-task-text">{pilot.notes}</p> : null}
      </section>}
    </> : null}
  </div>;
}
