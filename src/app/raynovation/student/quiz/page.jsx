import Link from 'next/link';
import { redirect } from 'next/navigation';
import StudentDashboardShell from '../StudentDashboardShell';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { formatLagosDateTime } from '@/lib/raynovation/quiz-schedule';
import { getRaynovationQuizAlert, getRaynovationStudentQuiz } from '@/lib/raynovation/student-quiz';

export const dynamic = 'force-dynamic';

function quizStatusCopy(quiz, windowState) {
  if (quiz.attempt_status === 'in_progress') {
    return {
      title: 'Your quiz is in progress',
      detail: windowState === 'ended' || windowState === 'closed'
        ? 'New attempts are closed. Continue your already-started attempt before the timer expires.'
        : 'Continue your timed attempt before the timer expires.',
      tone: 'active',
    };
  }
  if (quiz.attempt_status === 'submitted' || quiz.attempt_status === 'expired') {
    return {
      title: 'Your attempt has been recorded',
      detail: windowState === 'ended' || windowState === 'closed'
        ? 'The quiz is closed to new attempts. Your one allowed attempt is recorded; open the quiz to view your result.'
        : 'You have used your one allowed attempt. Open the quiz to view your result.',
      tone: 'complete',
    };
  }
  if (windowState === 'scheduled') {
    return {
      title: 'The quiz is not open yet',
      detail: `It is scheduled to open ${formatLagosDateTime(quiz.opens_at)} Nigeria time. Return here when it opens.`,
      tone: 'waiting',
    };
  }
  if (windowState === 'ended' || windowState === 'closed') {
    return {
      title: 'The quiz is closed',
      detail: 'New attempts are no longer being accepted. If another assessment window is scheduled, its details will appear here.',
      tone: 'closed',
    };
  }
  return {
    title: 'The quiz is open',
    detail: 'You can begin your one timed attempt now. Make sure you have enough time to finish before starting.',
    tone: 'active',
  };
}

export default async function RaynovationStudentQuizPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');

  const quiz = await getRaynovationStudentQuiz(student.user_id);
  const windowState = quiz?.window_state || null;
  const status = quiz ? quizStatusCopy(quiz, windowState) : null;
  const canOpenQuiz = quiz && (quiz.attempt_status || windowState === 'open');
  const actionLabel = quiz?.attempt_status === 'in_progress'
    ? 'Continue quiz'
    : quiz?.attempt_id
      ? 'View result'
      : 'Start quiz';

  return (
    <StudentDashboardShell student={student} activeSection="quiz" quizAlert={getRaynovationQuizAlert(quiz)}>
      <main className="ryst-content ryst-quiz-page">
        <div className="ryst-quiz-page-heading">
          <p className="ryst-eyebrow">RAYNOVATION 1.0 · ASSESSMENT</p>
          <h1>Your quiz</h1>
          <p>See the assessment details and when you can begin your attempt.</p>
        </div>

        {quiz ? (
          <section className={`ryst-quiz-detail-card ryst-quiz-detail-${status.tone}`} aria-labelledby="ryst-quiz-title">
            <div className="ryst-quiz-detail-heading">
              <div>
                <span className={`ryst-quiz-availability ryst-quiz-availability-${status.tone}`}><i aria-hidden="true" />{status.title}</span>
                <span className="ryst-eyebrow">RAYNOVATION ASSESSMENT</span>
                <h2 id="ryst-quiz-title">{quiz.title}</h2>
                <p>{quiz.description}</p>
              </div>
              <span className="ryst-quiz-mark" aria-hidden="true">R<small>1.0</small></span>
            </div>

            <dl className="ryst-quiz-detail-stats">
              <div><dt>Questions</dt><dd>{quiz.question_count}</dd></div>
              <div><dt>Time limit</dt><dd>{Math.ceil(quiz.duration_seconds / 60)} minutes</dd></div>
              <div><dt>Attempts allowed</dt><dd>One</dd></div>
              <div><dt>Opens</dt><dd>{quiz.opens_at ? `${formatLagosDateTime(quiz.opens_at)} · Nigeria time` : 'Available now'}</dd></div>
              <div><dt>Stops new attempts</dt><dd>{quiz.closes_at ? `${formatLagosDateTime(quiz.closes_at)} · Nigeria time` : 'When stopped by admin'}</dd></div>
            </dl>

            <div className={`ryst-quiz-status-message ryst-quiz-message-${status.tone}`} role="status">
              <span className="ryst-quiz-message-indicator" aria-hidden="true" />
              <div><strong>{status.title}</strong><p>{status.detail}</p></div>
            </div>

            {canOpenQuiz ? (
              <Link className="ryst-primary-button ryst-quiz-start-button" href={quiz.attempt_id && quiz.attempt_status !== 'in_progress' ? '/student/quiz/result' : `/quiz/${quiz.slug}`}>
                {actionLabel}
              </Link>
            ) : null}
          </section>
        ) : (
          <section className="ryst-quiz-empty" aria-live="polite">
            <span className="ryst-eyebrow">ASSESSMENT STATUS</span>
            <h2>No quiz is available yet</h2>
            <p>The Raynovation team will add the assessment here when it is ready. Check this tab again for quiz details and its opening time.</p>
          </section>
        )}
      </main>
    </StudentDashboardShell>
  );
}
