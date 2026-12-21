import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly } from '@/lib/raynovation/learning-calendar';
import { TaskForm } from '../TaskForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Add Learning Activity | Wemray Admin' };

export default async function NewActivityPage({ searchParams }) {
  await requireAdmin();
  const [cohorts, search] = await Promise.all([listCalendarCohorts(), searchParams]);
  const cohort = isCalendarId(search?.cohort) && cohorts.some((c) => c.id === search.cohort) ? search.cohort : '';
  const date = isDateOnly(search?.date) ? search.date : '';
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href="/admin/raynovation/tasks">← All activities</Link>
      <header className="rl-admin-heading"><span className="rl-kicker">Learning activity</span><h1>Add activity</h1><p>Create a video, practice activity or project for a cohort.</p></header>
      <section className="rl-panel">
        {cohorts.length ? <TaskForm cohorts={cohorts} initialCohort={cohort} initialDate={date} /> : <>
          <p className="rl-muted">Create a cohort before adding activities.</p>
          <Link className="rl-button" href="/admin/raynovation/calendar">Open calendar</Link>
        </>}
      </section>
    </div>
  );
}
