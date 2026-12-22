import Link from 'next/link';
import { Award } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { pool } from '@/lib/db';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { getCohortProgressRoster, listUnmatchedTrackApplications } from '@/lib/raynovation/learning-progress';
import IssueCertificateForm from './IssueCertificateForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Attendance and Certificates | Wemray Admin' };

export default async function ProgressPage({ searchParams }) {
  await requireAdmin();
  const [all, search] = await Promise.all([listCalendarCohorts(), searchParams]);
  const cohorts = all.filter((c) => c.status === 'published');
  const cohort = cohorts.find((c) => c.id === search?.cohort) || cohorts[0];
  const [roster, unmatched] = await Promise.all([
    cohort ? getCohortProgressRoster(pool, cohort.id) : null, listUnmatchedTrackApplications(pool),
  ]);
  return <div className="rl-admin-page">
    <Link className="rl-back" href="/admin/raynovation">← Raynovation workspace</Link>
    <header className="rl-admin-heading">
      <span className="rl-kicker"><Award size={15} aria-hidden="true" /> Student progress</span>
      <h1>Attendance and certificates</h1>
      <p>Review class joins and completed activities. Certificates require at least 90% attendance and every published activity completed.</p>
    </header>
    <section className="rl-panel">
      <h2>Track calendar</h2>
      {cohorts.length ? <form className="rl-task-filters" method="get">
        <label className="rl-field"><span>Calendar</span><select name="cohort" defaultValue={cohort.id}>
          {cohorts.map((c) => <option value={c.id} key={c.id}>{c.name} · {c.track_label}</option>)}
        </select></label><button className="rl-outline-button">View progress</button>
      </form> : <p className="rl-muted">Publish a track calendar first.</p>}
    </section>
    {unmatched.length ? <section className="rl-panel">
      <h2>Students without a published track calendar</h2>
      <p className="rl-muted">Publish the matching calendar or review an inactive track on the application.</p>
      <div className="rl-list">{unmatched.map((item) => <Link className="rl-list-link" key={item.id} href={'/admin/raynovation-applications/' + item.id}>
        <span><strong>{item.first_name} {item.last_name}</strong><small>{item.track_label}</small></span><span>Review application →</span>
      </Link>)}</div>
    </section> : null}
    {roster ? <section className="rl-panel">
      <h2>{cohort.name}</h2>
      <p className="rl-muted">{roster.class_count} scheduled classes · {roster.task_count} published activities · {roster.ended ? 'Programme ended' : 'Programme in progress or upcoming'}</p>
      {roster.students.length ? <div className="rl-list">{roster.students.map((student) => <article className="rl-panel" key={student.user_id}>
        <h3>{student.name || student.email}</h3><p className="rl-muted">{student.email}</p>
        <p>Certificate name · <strong>{student.certificate_name || student.name || student.email}</strong></p>
        <p>Attendance {student.attendedCount}/{roster.class_count} · {student.attendancePercent}%</p>
        <p>Activities {student.completedCount}/{roster.task_count}</p>
        {student.reference ? <p className="rl-success">Certificate issued · {student.reference}</p>
          : student.eligible ? <IssueCertificateForm cohortId={cohort.id} studentId={student.user_id} />
          : <p className="rl-notice">Certificate locked · {!roster.ended ? 'Programme has not ended. ' : ''}
            {!student.attendanceMet ? 'Attendance below 90%. ' : ''}{!student.tasksMet ? 'Activities remain incomplete.' : ''}</p>}
      </article>)}</div> : <p className="rl-muted">No approved students use this calendar. Only the selected calendar for each track appears to students.</p>}
    </section> : null}
  </div>;
}
