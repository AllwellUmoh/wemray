import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly } from '@/lib/raynovation/learning-calendar';
import { TaskForm } from '@/app/admin/(protected)/raynovation/tasks/TaskForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Add Track Activity | Raynovation Trainer' };

export default async function NewTrainerTaskPage({ searchParams }) {
  const trainer = await requireTrainer();
  const params = await searchParams;
  const cohorts = await listCalendarCohorts({ trackKeys: trainer.trackKeys });
  const requestedTrack = trainer.trackKeys.includes(params?.track) ? params.track : '';
  const scoped = requestedTrack ? cohorts.filter((item) => item.track_key === requestedTrack) : cohorts;
  const cohortId = isCalendarId(params?.cohort) && scoped.some((item) => item.id === params.cohort) ? params.cohort : '';
  const date = isDateOnly(params?.date) ? params.date : '';
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href={'/trainer/tasks' + (requestedTrack ? '?track=' + requestedTrack : '')}>← Track activities</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">LEARNING PLAN</p><h1>Add an activity</h1>
      <p>Schedule a task, video, quiz or project for one of your assigned tracks.</p></header>
    <section className="rl-panel">
      {scoped.length ? <TaskForm cohorts={scoped} initialCohort={cohortId} initialDate={date} /> : <>
        <p className="rl-muted">Create a calendar for one of your tracks before adding activities.</p>
        <Link className="rl-button" href={'/trainer/calendar' + (requestedTrack ? '?track=' + requestedTrack : '')}>Open track calendars</Link>
      </>}
    </section>
  </main>;
}
