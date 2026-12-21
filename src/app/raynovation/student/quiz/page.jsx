import Link from 'next/link';
import { redirect } from 'next/navigation';
import StudentDashboardShell from '../StudentDashboardShell';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { formatLagosDateTime } from '@/lib/raynovation/quiz-schedule';
import { getRaynovationQuizAlert, getRaynovationStudentQuiz } from '@/lib/raynovation/student-quiz';

export const dynamic = 'force-dynamic';

export default async function RaynovationStudentQuizPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');

  const quiz = await getRaynovationStudentQuiz(student.user_id);
  const completed = ['submitted', 'expired'].includes(quiz?.attempt_status);
  const inProgress = quiz?.attempt_status === 'in_progress';
  const open = quiz?.window_state === 'open';
  const scheduled = quiz?.window_state === 'scheduled';
  const status = completed ? 'Attempt recorded' : inProgress ? 'In progress' : open ? 'Open' : scheduled ? 'Scheduled' : 'Closed';
  const tone = completed ? 'complete' : open || inProgress ? 'active' : scheduled ? 'waiting' : 'closed';
  const action = completed ? 'View result' : inProgress ? 'Continue quiz' : 'Start quiz';
  const message = scheduled && quiz?.opens_at
    ? `Opens ${formatLagosDateTime(quiz.opens_at)} Nigeria time.`
    : 'New attempts are currently closed. Check back for updates.';

  return (
    <StudentDashboardShell student={student} activeSection="quiz" quizAlert={getRaynovationQuizAlert(quiz)} communityEligible={completed && quiz.has_answers}>
      <main className="ryst-content ryst-quiz-page">
        <div className="ryst-quiz-page-heading">
          <p className="ryst-eyebrow">RAYNOVATION 1.0</p>
          <h1>Your quiz</h1>
        </div>
        {quiz ? (
          <section className="ryst-quiz-detail-card ryst-quiz-compact" aria-labelledby="ryst-quiz-title">
            <div className="ryst-quiz-detail-heading">
              <div>
                <span className={`ryst-quiz-availability ryst-quiz-availability-${tone}`}><i aria-hidden="true" />{status}</span>
                <h2 id="ryst-quiz-title">{quiz.title}</h2>
                <p>{quiz.question_count} questions <span aria-hidden="true">·</span> {Math.ceil(quiz.duration_seconds / 60)} minutes <span aria-hidden="true">·</span> One attempt</p>
              </div>
              <span className="ryst-quiz-mark" aria-hidden="true">R<small>1.0</small></span>
            </div>
            {completed || inProgress || open ? (
              <div className="ryst-quiz-compact-action">
                {open && !completed && !inProgress && quiz.closes_at ? <p>Available until {formatLagosDateTime(quiz.closes_at)} Nigeria time.</p> : null}
                <Link className="ryst-primary-button ryst-quiz-start-button" href={completed ? '/student/quiz/result' : `/quiz/${quiz.slug}`}>{action}</Link>
              </div>
            ) : <p className="ryst-quiz-compact-message" role="status">{message}</p>}
          </section>
        ) : (
          <section className="ryst-quiz-empty" aria-live="polite">
            <h2>No quiz available yet</h2>
            <p>Check this tab for updates from the Raynovation team.</p>
          </section>
        )}
      </main>
    </StudentDashboardShell>
  );
}
