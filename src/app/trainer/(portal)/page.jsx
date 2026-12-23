import Link from 'next/link';
import { CalendarDays, ClipboardCheck, UsersRound } from 'lucide-react';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { listAdminLearningTasks } from '@/lib/raynovation/learning-tasks-data';
import { listTrainerStudents } from '@/lib/raynovation/trainer-data';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trainer Dashboard | Raynovation' };

export default async function TrainerDashboardPage() {
  const trainer = await requireTrainer();
  const [students, cohorts, tasks] = await Promise.all([
    listTrainerStudents(trainer.trackKeys),
    listCalendarCohorts({ trackKeys: trainer.trackKeys }),
    listAdminLearningTasks({ trackKeys: trainer.trackKeys }),
  ]);
  const pendingReviews = tasks.reduce((total, task) => total + Number(task.pending_count || 0) + Number(task.pending_completion_count || 0), 0);
  const firstName = trainer.user.name?.trim().split(/\s+/)[0] || 'there';
  return <main className="trainer-content rl-admin-page">
    <header className="trainer-page-header">
      <p className="trainer-kicker">RAYNOVATION · TRAINER SPACE</p>
      <h1>Welcome, {firstName}.</h1>
      <p>Manage your track’s learning plan, support your students and review the work they share.</p>
    </header>
    <div className="trainer-overview-grid">
      <article className="trainer-stat-card"><strong>{students.length}</strong><span>Students on your tracks</span></article>
      <article className="trainer-stat-card"><strong>{cohorts.length}</strong><span>Track calendars</span></article>
      <article className="trainer-stat-card"><strong>{pendingReviews}</strong><span>Work awaiting review</span></article>
    </div>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Your tracks</h2><p className="rl-muted">Each track has its own calendar, activities and student roster.</p></div></div>
      <div className="trainer-track-list">
        {trainer.tracks.map((track) => {
          const trackCohorts = cohorts.filter((cohort) => cohort.track_key === track.track_key);
          const trackStudents = students.filter((student) => student.track_key === track.track_key);
          const trackPending = tasks.filter((task) => task.track_key === track.track_key)
            .reduce((total, task) => total + Number(task.pending_count || 0) + Number(task.pending_completion_count || 0), 0);
          return <div className="trainer-track-link" key={track.track_key}>
            <strong>{track.track_label}</strong>
            <small>{trackStudents.length} students · {trackCohorts.length} calendars · {trackPending} to review</small>
            <span className="trainer-track-actions"><Link href={'/trainer/calendar?track=' + track.track_key}><CalendarDays size={14} aria-hidden="true" />Calendar</Link>
              <Link href={'/trainer/tasks?track=' + track.track_key}><ClipboardCheck size={14} aria-hidden="true" />Tasks</Link>
              <Link href={'/trainer/students?track=' + track.track_key}><UsersRound size={14} aria-hidden="true" />Students</Link></span>
          </div>;
        })}
      </div>
    </section>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Review queue</h2><p className="rl-muted">Submitted work and completed tasks waiting for your feedback.</p></div><Link className="rl-outline-button" href="/trainer/tasks?review=needed">Open review queue</Link></div>
      {pendingReviews ? <p className="rl-notice">{pendingReviews} student item{pendingReviews === 1 ? '' : 's'} need{pendingReviews === 1 ? 's' : ''} your review.</p>
        : <p className="rl-muted">You’re all caught up. New student work will appear here.</p>}
    </section>
  </main>;
}
