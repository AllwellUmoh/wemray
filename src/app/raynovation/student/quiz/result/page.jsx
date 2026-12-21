import Link from 'next/link';
import { redirect } from 'next/navigation';
import StudentDashboardShell from '../../StudentDashboardShell';
import { query } from '@/lib/db';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';
import { getRaynovationCommunityUrl } from '@/lib/raynovation/site-url';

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
  const communityUrl = getRaynovationCommunityUrl();

  let resultTitle;
  let resultCopy;
  if (awarded && application.scholarship_decision_source === 'quiz_pass') {
    resultTitle = 'You earned a scholarship place';
    resultCopy = 'You reached the 50% pass mark. Congratulations: your Raynovation scholarship has been granted automatically, and your selected training track is now confirmed.';
  } else if (awarded && application.scholarship_decision_source === 'admin_override') {
    resultTitle = 'Your scholarship has been granted';
    resultCopy = 'Your quiz score was below the automatic pass mark, but the Raynovation team reviewed your readiness commitments and granted you a scholarship place.';
  } else if (awarded) {
    resultTitle = 'Your scholarship is confirmed';
    resultCopy = 'The Raynovation team has granted your scholarship. Check your student dashboard and email for the next steps.';
  } else if (application?.status === 'revoked') {
    resultTitle = 'Your scholarship status has changed';
    resultCopy = 'The Raynovation team has updated your scholarship status. Please check your email or contact the team if you need help.';
  } else if (application?.status === 'not_selected' && application.scholarship_decision_source === 'quiz_fail' && readinessEligible) {
    resultTitle = 'Your result is ready for review';
    resultCopy = 'You did not reach the 50% automatic scholarship pass mark. Your application confirms that you have the required equipment, internet, availability, and guarantor, so the admin team can still review it and grant a scholarship manually. If you are not selected this cohort, we hope you will return for the next one.';
  } else {
    resultTitle = 'We hope to see you next cohort';
    resultCopy = 'You did not reach the 50% scholarship pass mark for this cohort. Thank you for showing up and giving the assessment your effort. We would be glad to welcome you back for the next cohort.';
  }

  return (
    <StudentDashboardShell student={student} activeSection="quiz" communityEligible={attempt.has_answers}>
      <main className="ryst-content ryst-quiz-page">
        <div className="ryst-quiz-page-heading">
          <p className="ryst-eyebrow">RAYNOVATION 1.0 · YOUR ASSESSMENT</p>
          <h1>Quiz result</h1>
          <p>Your 20-minute attempt has been recorded. Here is your result and what happens next.</p>
        </div>

        <section className="ryst-result-card" aria-live="polite">
          <div className={`ryst-result-symbol ${awarded ? 'ryst-result-symbol-success' : ''}`} aria-hidden="true">{awarded ? '✓' : 'R'}</div>
          <span className="ryst-eyebrow">{attempt.title}</span>
          <h2>{resultTitle}</h2>
          <p className="ryst-result-copy">{resultCopy}</p>
          <div className="ryst-quiz-score"><strong>{score}<small>/{possibleScore}</small></strong><span>{percentage}%</span></div>
          <p className="ryst-result-score-note">Automatic scholarship awards require a score of at least 50%.</p>

          {attempt.has_answers ? <div className="ryst-community-card">
            <span className="ryst-eyebrow">RAYNOVATION COMMUNITY</span>
            <h3>Stay connected with your cohort</h3>
            <p>Join the official WhatsApp community for program updates, encouragement, and next steps.</p>
            <a className="ryst-primary-button ryst-community-button" href={communityUrl} target="_blank" rel="noopener noreferrer">
              Join the WhatsApp community
            </a>
            <a className="ryst-community-url" href={communityUrl} target="_blank" rel="noopener noreferrer">{communityUrl}</a>
          </div> : null}

          <div className="ryst-result-actions">
            <Link className="ryst-primary-button" href="/student">Return to dashboard</Link>
            <a className="ryst-result-help" href="mailto:hello@wemray.com">Need help? Email the Raynovation team</a>
          </div>
        </section>
      </main>
    </StudentDashboardShell>
  );
}
