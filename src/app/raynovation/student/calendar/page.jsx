import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { getStudentCalendar } from '@/lib/raynovation/learning-calendar-data';
import { listStudentLearningTasks } from '@/lib/raynovation/learning-tasks-data';
import { todayInTimeZone } from '@/lib/raynovation/learning-calendar';
import StudentDashboardShell from '../StudentDashboardShell';
import CalendarBrowser from './CalendarBrowser';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Class Calendar | Raynovation' };

export default async function StudentCalendarPage({ searchParams }) {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const [calendar, tasks] = await Promise.all([getStudentCalendar(student), listStudentLearningTasks(student)]);
  const search = await searchParams;
  const activities = tasks.map(({ id, title, kind, calendar_date, status, is_open, submission_mode, completed_at }) =>
    ({ id, title, kind, calendar_date, status, is_open, submission_mode, completed: Boolean(completed_at) }));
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
