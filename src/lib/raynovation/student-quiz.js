import { query } from '@/lib/db';
import { getQuizWindowState } from '@/lib/raynovation/quiz-schedule';

export async function getRaynovationStudentQuiz(userId) {
  const result = await query(
    `select q.id, q.slug, q.title, q.description, q.duration_seconds, q.status,
            q.opens_at, q.closes_at,
            30 as question_count,
            a.id as attempt_id, a.status as attempt_status,
            exists (
              select 1 from raynovation_quiz_responses r
              where r.attempt_id = a.id and r.answer is not null
                and r.answer not in ('null'::jsonb, '""'::jsonb, '[]'::jsonb)
            ) as has_answers
     from raynovation_quizzes q
     left join raynovation_quiz_attempts a
       on a.quiz_id = q.id and a.student_user_id = $1
     where q.status in ('published', 'closed') or a.id is not null
     order by q.published_at desc nulls last, q.id desc
     limit 1`,
    [userId],
  );
  const quiz = result.rows[0] || null;
  return quiz ? { ...quiz, window_state: getQuizWindowState(quiz) } : null;
}

export function getRaynovationQuizAlert(quiz) {
  if (!quiz || quiz.window_state !== 'open' || quiz.attempt_id) return null;
  return {
    slug: quiz.slug,
    title: quiz.title,
    closesAt: quiz.closes_at ? new Date(quiz.closes_at).toISOString() : null,
    questionCount: quiz.question_count,
    durationSeconds: quiz.duration_seconds,
  };
}
