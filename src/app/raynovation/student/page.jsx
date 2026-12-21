import { redirect } from 'next/navigation';
import StudentDashboardShell from './StudentDashboardShell';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { getRaynovationQuizAlert, getRaynovationStudentQuiz } from '@/lib/raynovation/student-quiz';

function scholarshipStatus(status, decisionSource) {
  if (status === 'accepted' || status === 'selected') {
    const detail = decisionSource === 'quiz_pass'
      ? 'You passed the quiz and your scholarship was granted automatically. The Raynovation team will share your next steps.'
      : decisionSource === 'admin_override'
        ? 'The Raynovation team reviewed your readiness commitments and granted you a scholarship place.'
        : 'You have been selected for a scholarship place. The Raynovation team will share your next steps.';
    return { title: 'Scholarship confirmed', detail, tone: 'success' };
  }
  if (status === 'revoked') {
    return { title: 'Scholarship place withdrawn', detail: 'Your scholarship status has changed. Please check your email for an update from the Raynovation team, or contact us if you need to discuss it.', tone: 'neutral' };
  }
  if (status === 'not_selected') {
    return { title: 'No scholarship place this round', detail: 'Our team has completed its review. Please check your email for a personal update, and remember this decision does not define your potential.', tone: 'neutral' };
  }
  if (status === 'reviewing') {
    return { title: 'Under review', detail: 'Our team is carefully reviewing your application. We’ll update this page when a decision is ready.', tone: 'review' };
  }
  return { title: 'Application received', detail: 'Your application is with the Raynovation team. We’ll update this page when the review moves forward.', tone: 'review' };
}

export default async function RaynovationStudentDashboardPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const status = scholarshipStatus(student.status, student.scholarship_decision_source);
  const firstName = student.name?.trim().split(/\s+/)[0] || 'there';
  const applied = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }).format(new Date(student.applied_at));
  const quiz = await getRaynovationStudentQuiz(student.user_id);

  return (
    <StudentDashboardShell student={student} quizAlert={getRaynovationQuizAlert(quiz)} communityEligible={quiz?.has_answers && ['submitted', 'expired'].includes(quiz.attempt_status)}>
      <main className="ryst-content">
        <div className="ryst-welcome">
          <div><p className="ryst-eyebrow">YOUR NEXT CHAPTER STARTS HERE</p><h1>Hello, {firstName}.</h1><p>Here’s where things stand with your Raynovation application.</p></div>
          <div className="ryst-welcome-mark" aria-hidden="true">R<span>1.0</span></div>
        </div>
        <section className={`ryst-status-card ryst-status-${status.tone}`} aria-label="Scholarship status">
          <div className="ryst-status-icon" aria-hidden="true">{status.tone === 'success' ? '✓' : '…'}</div>
          <div><span className="ryst-eyebrow">SCHOLARSHIP STATUS</span><h2>{status.title}</h2><p>{status.detail}</p></div>
        </section>
        <div className="ryst-info-grid">
          <section className="ryst-info-card ryst-track-card"><div className="ryst-card-heading"><span className="ryst-card-icon">↗</span><span className="ryst-eyebrow">YOUR SELECTED TRACK</span></div><h2>{student.track_label}</h2><p>This is the training track you chose on your application. Your scholarship place, if awarded, is tied to this track.</p></section>
          <section className="ryst-info-card"><div className="ryst-card-heading"><span className="ryst-card-icon ryst-card-icon-soft">▤</span><span className="ryst-eyebrow">APPLICATION DETAILS</span></div><dl className="ryst-detail-list"><div><dt>Reference</dt><dd>{student.reference}</dd></div><div><dt>Submitted</dt><dd>{applied}</dd></div><div><dt>Contact email</dt><dd>{student.email}</dd></div></dl></section>
        </div>
        <aside className="ryst-support-note"><span aria-hidden="true">✦</span><p>We’re glad you took this step. If you have questions or need help, email <a href="mailto:hello@wemray.com">hello@wemray.com</a> and include your application reference.</p></aside>
      </main>
    </StudentDashboardShell>
  );
}
