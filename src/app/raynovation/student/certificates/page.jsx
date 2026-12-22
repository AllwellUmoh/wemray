import { redirect } from 'next/navigation';
import { Award } from 'lucide-react';
import Link from 'next/link';
import { pool } from '@/lib/db';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { getStudentLearningSummary } from '@/lib/raynovation/learning-progress';
import StudentDashboardShell from '../StudentDashboardShell';
import PrintCertificateButton from './PrintCertificateButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Certificates | Raynovation' };

export default async function StudentCertificatesPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const { progress, certificates } = await getStudentLearningSummary(pool, student);
  return <StudentDashboardShell student={student} activeSection="certificates">
    <div className="ryst-content rl-student-tasks">
      <header className="rl-student-heading"><span className="rl-student-kicker"><Award size={16} /> Your programme</span>
        <h1>Certificates</h1><p>Track your eligibility and print any certificates issued to you. <Link href="/student/profile">Check the name on your profile</Link> before your certificate is issued.</p></header>
      {progress ? <section className="rl-task-panel">
        <h2>{progress.track_label} eligibility</h2>
        <p>Attendance · {progress.attended_count}/{progress.class_count} classes ({progress.attendancePercent}%)</p>
        <p>Activities · {progress.completed_count}/{progress.task_count} completed</p>
        <p className="rl-calendar-muted">You need at least 90% attendance, all published activities completed, and the programme to finish.</p>
        <p className={progress.reference || progress.eligible ? 'rl-task-success' : 'rl-task-notice'}>
          {progress.reference ? 'Certificate issued' : progress.eligible ? 'Eligible for an administrator to issue your certificate.' : 'Certificate requirements are not yet met.'}
        </p>
      </section> : <section className="rl-task-panel"><p>Your track calendar has not been published yet.</p></section>}
      {certificates.map((certificate) => <section className="rl-task-panel rl-print-certificate" key={certificate.reference}>
        <div className="rl-certificate">
          <Award size={32} aria-hidden="true" />
          <p>WEMRAY · RAYNOVATION</p><h2>Certificate of completion</h2>
          <span>Presented to</span><strong>{certificate.recipient_name}</strong>
          <span>for completing {certificate.track_label}</span>
          <small>Issued {new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Africa/Lagos' }).format(new Date(certificate.issued_at))}</small>
          <small>Reference {certificate.reference}</small>
        </div>
        <div className="rl-print-action"><PrintCertificateButton /></div>
      </section>)}
    </div>
  </StudentDashboardShell>;
}
