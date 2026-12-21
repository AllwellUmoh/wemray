import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, ArrowUpRight, CheckCircle2, CircleAlert, Clock3, LayoutDashboard, Mail, MessageCircle } from 'lucide-react';
import StudentDashboardShell from '../../StudentDashboardShell';
import { query } from '@/lib/db';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';
import { getRaynovationCommunityUrl } from '@/lib/raynovation/community';
import './result.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Quiz Result | Raynovation',
  robots: { index: false, follow: false },
};

export default async function RaynovationQuizResultPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');

  const attemptResult = await query(
    `select a.id, a.status, a.score, a.possible_score, a.submitted_at, q.title,
            exists (
              select 1 from raynovation_quiz_responses r
              where r.attempt_id = a.id and r.answer is not null
                and r.answer not in ('null'::jsonb, '""'::jsonb, '[]'::jsonb)
            ) as has_answers
     from raynovation_quiz_attempts a
     join raynovation_quizzes q on q.id = a.quiz_id
     where a.student_user_id = $1 and a.status in ('submitted', 'expired')
     order by a.submitted_at desc nulls last, a.started_at desc
     limit 1`,
    [student.user_id],
  );
  const attempt = attemptResult.rows[0];
  if (!attempt) redirect('/student/quiz');

  await applyRaynovationQuizOutcome({ attemptId: attempt.id });
  const applicationResult = await query(
    `select status, scholarship_decision_source, has_laptop, has_smartphone,
            has_internet_access, available_for_sessions, has_guarantor
     from raynovation_applications
     where lower(email) = lower($1) and status <> 'deleted'
     order by created_at desc, id desc limit 1`,
    [student.email],
  );
  const application = applicationResult.rows[0];
  const score = Number(attempt.score) || 0;
  const possibleScore = Number(attempt.possible_score) || 0;
  const percentage = possibleScore > 0 ? Math.round((score / possibleScore) * 100) : 0;
  const readinessEligible = application && application.has_laptop && application.has_smartphone &&
    application.has_internet_access && application.available_for_sessions && application.has_guarantor;
  const awarded = ['accepted', 'selected'].includes(application?.status);
  const communityUrl = attempt.has_answers ? await getRaynovationCommunityUrl() : null;

  let resultTitle;
  let resultCopy;
  let resultStatus;
  let outcome;
  if (awarded && application.scholarship_decision_source === 'quiz_pass') {
    resultStatus = 'Scholarship awarded';
    outcome = 'awarded';
    resultTitle = 'You earned a scholarship place';
    resultCopy = 'You reached the 50% pass mark. Congratulations: your Raynovation scholarship has been granted automatically, and your selected training track is now confirmed.';
  } else if (awarded && application.scholarship_decision_source === 'admin_override') {
    resultStatus = 'Scholarship awarded';
    outcome = 'awarded';
    resultTitle = 'Your scholarship has been granted';
    resultCopy = 'Your quiz score was below the automatic pass mark, but the Raynovation team reviewed your readiness commitments and granted you a scholarship place.';
  } else if (awarded) {
    resultStatus = 'Scholarship confirmed';
    outcome = 'awarded';
    resultTitle = 'Your scholarship is confirmed';
    resultCopy = 'The Raynovation team has granted your scholarship. Check your student dashboard and email for the next steps.';
  } else if (application?.status === 'revoked') {
    resultStatus = 'Status updated';
    outcome = 'updated';
    resultTitle = 'Your scholarship status has changed';
    resultCopy = 'The Raynovation team has updated your scholarship status. Please check your email or contact the team if you need help.';
  } else if (application?.status === 'not_selected' && application.scholarship_decision_source === 'quiz_fail' && readinessEligible) {
    resultStatus = 'Eligible for review';
    outcome = 'review';
    resultTitle = 'Your result is ready for review';
    resultCopy = 'You scored below the 50% automatic pass mark. Your application confirms the required equipment, internet, availability, and guarantor. The Raynovation team can still review your application for a scholarship.';
  } else {
    resultStatus = 'Not selected this cohort';
    outcome = 'not-selected';
    resultTitle = 'We hope to see you next cohort';
    resultCopy = 'You did not reach the 50% scholarship pass mark for this cohort. Thank you for showing up and giving the assessment your effort. We would be glad to welcome you back for the next cohort.';
  }

  const StatusIcon = outcome === 'awarded' ? CheckCircle2 : outcome === 'review' ? Clock3 : CircleAlert;
  const scoreProgress = Math.max(0, Math.min(100, percentage));

  return (
    <StudentDashboardShell student={student} activeSection="quiz">
      <div className="ryst-content rr-result-page">
        <header className="rr-result-heading">
          <p className="ryst-eyebrow">RAYNOVATION 1.0 · ASSESSMENT</p>
          <h1>Quiz result</h1>
          <p>{attempt.title}</p>
        </header>

        <section className="rr-result-summary" data-outcome={outcome} aria-labelledby="rr-result-title">
          <div className="rr-result-message">
            <span className="rr-result-status"><StatusIcon size={16} aria-hidden="true" />{resultStatus}</span>
            <h2 id="rr-result-title">{resultTitle}</h2>
            <p>{resultCopy}</p>
          </div>
          <div className="rr-result-score">
            <div className="rr-result-ring" style={{ '--rr-score-progress': `${scoreProgress}%` }} aria-hidden="true">
              <div><strong>{percentage}%</strong></div>
            </div>
            <p><strong>{score} / {possibleScore}</strong> points</p>
            <small>50% automatic pass mark</small>
          </div>
        </section>

        <section className="rr-result-next" aria-labelledby="rr-next-title">
          <h2 id="rr-next-title">What’s next</h2>
          {attempt.has_answers ? <div className="rr-result-next-row">
            <span className="rr-result-next-icon" aria-hidden="true"><MessageCircle size={22} /></span>
            <div className="rr-result-next-copy">
              <h3>Join the WhatsApp community</h3>
              <p>Get program updates and stay connected with your cohort.</p>
            </div>
            <a className="rr-result-primary" href={communityUrl} target="_blank" rel="noopener noreferrer">
              Join community <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div> : null}

          <div className="rr-result-next-row">
            <span className="rr-result-next-icon" aria-hidden="true"><LayoutDashboard size={22} /></span>
            <div className="rr-result-next-copy">
              <h3>Student dashboard</h3>
              <p>Check your scholarship status and program information.</p>
            </div>
            <Link className={attempt.has_answers ? 'rr-result-secondary' : 'rr-result-primary'} href="/student">
              Go to dashboard <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
        <a className="rr-result-help" href="mailto:hello@wemray.com"><Mail size={16} aria-hidden="true" /> Need help? Email the Raynovation team</a>
      </div>
    </StudentDashboardShell>
  );
}
