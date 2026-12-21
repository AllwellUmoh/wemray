import { notFound, redirect } from 'next/navigation';
import QuizRunner from './QuizRunner';
import CommunityInvitePrompt from '../../student/CommunityInvitePrompt';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { getRaynovationCommunityUrl } from '@/lib/raynovation/site-url';
import { query } from '@/lib/db';
import { formatLagosDateTime } from '@/lib/raynovation/quiz-schedule';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Raynovation Quiz | Wemray Technology',
  robots: { index: false, follow: false },
};

export default async function RaynovationQuizPage({ params }) {
  const { slug } = await params;
  const context = await getRaynovationStudentContext();
  if (!context) redirect(`/student/login?next=${encodeURIComponent(`/quiz/${slug}`)}`);
  if (context.student.must_change_password) redirect('/student/change-password');

  const quizResult = await query(
    `select id, slug, title, description, duration_seconds, status, version, opens_at, closes_at,
            case when status <> 'published' then status
                 when opens_at is not null and opens_at > now() then 'scheduled'
                 when closes_at is not null and closes_at <= now() then 'ended'
                 else 'open' end as window_state,
            30 as question_count
     from raynovation_quizzes where slug = $1 limit 1`,
    [slug],
  );
  const quiz = quizResult.rows[0];
  if (!quiz) notFound();

  const attemptResult = await query(
    `select id, status, started_at, expires_at, submitted_at, score, possible_score
     from raynovation_quiz_attempts
     where quiz_id = $1 and student_user_id = $2 limit 1`,
    [quiz.id, context.student.user_id],
  );
  const attempt = attemptResult.rows[0] || null;
  if (quiz.status === 'draft' && !attempt) notFound();

  return (
    <>
      <div className="ryst-quiz-page">
      <QuizRunner
        quiz={{
          slug: quiz.slug,
          title: quiz.title,
          description: quiz.description,
          durationSeconds: quiz.duration_seconds,
          questionCount: quiz.question_count,
          status: quiz.window_state === 'open' ? 'published' : quiz.window_state,
          opensAtLabel: formatLagosDateTime(quiz.opens_at),
        }}
        existingAttempt={attempt ? {
          id: attempt.id,
          status: attempt.status,
          startedAt: attempt.started_at?.toISOString?.() || attempt.started_at,
          expiresAt: attempt.expires_at?.toISOString?.() || attempt.expires_at,
          submittedAt: attempt.submitted_at?.toISOString?.() || attempt.submitted_at,
          score: attempt.score,
          possibleScore: attempt.possible_score,
        } : null}
        studentName={context.student.name}
      />
      </div>
      <CommunityInvitePrompt
        studentId={context.student.user_id}
        loginAt={context.student.last_login_at}
        joinedAt={context.student.community_joined_at}
        communityUrl={getRaynovationCommunityUrl()}
      />
    </>
  );
}
