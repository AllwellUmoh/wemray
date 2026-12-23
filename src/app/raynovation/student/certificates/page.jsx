import { redirect } from 'next/navigation';
import './certificate.css';
import Image from 'next/image';
import { Award, BadgeCheck } from 'lucide-react';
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
        <article className="credential" aria-label={'Certificate for ' + certificate.recipient_name}>
          <div className="credential-frame">
            <header>
              <span><Image src="/logo.png" width={44} height={44} alt="" />WEMRAY</span>
              <b>RAYNOVATION</b>
            </header>
            <div className="credential-heading">
              <h2>Certificate</h2>
              <span>of completion</span>
            </div>
            <div className="credential-recipient">
              <p>Presented to</p>
              <strong className={certificate.recipient_name.length > 38 ? 'long-name' : ''}>{certificate.recipient_name}</strong>
              <p>for successfully completing the Raynovation programme in</p>
              <b>{certificate.track_label}</b>
            </div>
            <footer>
              <div><span>Issued on</span>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Africa/Lagos' }).format(new Date(certificate.issued_at))}</div>
              <div className="credential-seal"><BadgeCheck aria-hidden="true" strokeWidth={1.4} /></div>
              <div><span>Certificate ID</span>{certificate.reference}</div>
            </footer>
            <small>Wemray Technology in partnership with Nexab Solutions Ltd</small>
          </div>
        </article>
        <div className="rl-print-action"><PrintCertificateButton /></div>
      </section>)}
    </div>
  </StudentDashboardShell>;
}
