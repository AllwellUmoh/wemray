import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { getStudentCalendar } from '@/lib/raynovation/learning-calendar-data';
import { formatTaskMoment, listStudentLearningTasks } from '@/lib/raynovation/learning-tasks-data';
import { addCalendarDays, todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import StudentDashboardShell from '../StudentDashboardShell';
import CalendarBrowser from './CalendarBrowser';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Class Calendar | Raynovation' };

export default async function StudentCalendarPage({ searchParams }) {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const [calendar, tasks] = await Promise.all([getStudentCalendar(student), listStudentLearningTasks(student)]);
  const search = await searchParams;
  const activities = tasks.flatMap(({ id, title, kind, template_key, calendar_date, release_date, due_date, due_at, time_zone, status, is_open, submission_mode, completed_at, review_state }) => {
    const displayDate = /^weekly-week-[1-5]-friday-task$/.test(template_key || '') ? release_date : calendar_date;
    const item = { id, title, kind, calendar_date: displayDate, status, is_open, submission_mode,
      due_label: /^weekly-week-[1-5]-friday-task$/.test(template_key || '') && due_at ? formatTaskMoment(due_at, time_zone) : null,
      completed: Boolean(completed_at || review_state === 'reviewed') };
    if (kind !== 'collaboration' || !release_date || !due_date) return [item];
    return [
      { date: release_date, label: 'Kickoff' },
      { date: addCalendarDays(release_date, 7), label: 'Build and check in' },
      { date: addCalendarDays(release_date, 14), label: 'Prepare presentation' },
      { date: due_date, label: 'Final submission' },
    ].filter(({ date }) => date <= due_date).map(({ date, label }) => ({
      ...item, title: title + ' · ' + label, calendar_date: date, occurrence_key: id + '-' + label,
    }));
  });
  const sessions = (calendar?.sessions || []).map(({ join_url, ...session }) => ({ ...session, has_join_link: Boolean(join_url) }));
  return (
    <StudentDashboardShell student={student} activeSection="calendar">
      <div className="ryst-content rl-student-calendar">
        <header className="rl-student-heading">
          <span className="rl-student-kicker"><CalendarDays size={16} aria-hidden="true" /> Your programme</span>
          <h1>Learning calendar</h1>
          <p>{calendar ? calendar.cohort.name + ' · ' + calendar.cohort.track_label : 'Your cohort schedule will appear here when it is published.'}</p>
        </header>
        {calendar ? <>
          {calendar.cohort.pilot_week ? <p className="rl-task-notice">Pilot preview · Week {calendar.cohort.pilot_week} is available while the team reviews the schedule.</p> : null}
          <p className="rl-zone-note"><MapPin size={15} aria-hidden="true" /> Times shown in {calendar.cohort.time_zone}</p>
          {search?.join === 'unavailable' ? <p className="rl-task-notice" role="alert">This class is not currently available to join. Please check its scheduled time.</p> : null}
          <CalendarBrowser sessions={sessions} activities={activities} timeZone={calendar.cohort.time_zone}
            today={todayInTimeZone(calendar.cohort.time_zone)} startDate={calendar.cohort.start_date} pilotStart={calendar.cohort.pilot_start} />
        </> : <section className="rl-calendar-empty">
          <span><CalendarDays size={26} aria-hidden="true" /></span>
          <h2>No published calendar yet</h2>
          <p>Your classes and activities will appear when the team publishes a calendar for {student.track_label}.</p>
          <Link className="rl-join-button" href="/student">Back to overview</Link>
        </section>}
      </div>
    </StudentDashboardShell>
  );
}
