import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { formatCalendarDate } from '@/lib/raynovation/learning-calendar';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { CohortCreateForm } from '@/app/admin/(protected)/raynovation/calendar/CalendarForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Track Calendars | Raynovation Trainer' };

export default async function TrainerCalendarPage({ searchParams }) {
  const trainer = await requireTrainer();
  const params = await searchParams;
  const selectedTrack = trainer.trackKeys.includes(params?.track) ? params.track : '';
  const cohorts = await listCalendarCohorts({ trackKeys: trainer.trackKeys });
  const filtered = selectedTrack ? cohorts.filter((cohort) => cohort.track_key === selectedTrack) : cohorts;
  const tracks = trainer.tracks.map((track) => ({ key: track.track_key, label: track.track_label }));
  return <main className="trainer-content rl-admin-page">
    <header className="trainer-page-header"><p className="trainer-kicker"><CalendarDays size={15} aria-hidden="true" /> LEARNING SCHEDULE</p>
      <h1>Track calendars</h1><p>Create and adjust calendars for tracks assigned to you. Published sessions and tasks are shown to eligible students on that track.</p>
    </header>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Create a calendar</h2><p className="rl-muted">Start with the Monday date, then adjust class dates and times as needed.</p></div></div>
      <CohortCreateForm tracks={tracks} />
    </section>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Existing calendars</h2><p className="rl-muted">{filtered.length} calendar{filtered.length === 1 ? '' : 's'} on your assigned tracks.</p></div></div>
      <form className="rl-task-filters" method="get">
        <label className="rl-field"><span>Track</span><select name="track" defaultValue={selectedTrack}>
          <option value="">All assigned tracks</option>{tracks.map((track) => <option key={track.key} value={track.key}>{track.label}</option>)}
        </select></label><button className="rl-outline-button" type="submit">Filter</button>
      </form>
      {filtered.length ? <div className="rl-list">{filtered.map((cohort) => <Link className="rl-list-link" key={cohort.id} href={'/trainer/calendar/' + cohort.slug}>
        <span><strong>{cohort.name}</strong><small>{cohort.track_label} · Starts {formatCalendarDate(cohort.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
        <span className="rl-list-meta"><span className={'rl-pill rl-' + cohort.status}>{cohort.status}</span><small>{cohort.student_count} students · {cohort.session_count} classes</small></span>
      </Link>)}</div> : <p className="rl-muted">No calendars yet. Create one for a track assigned to you.</p>}
    </section>
  </main>;
}
