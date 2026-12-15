import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { query } from '@/lib/db';
import QuizDraftForm from '../../QuizDraftForm';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Edit quiz | Wemray Admin',
  robots: { index: false, follow: false },
};

export default async function EditRaynovationQuizPage({ params }) {
  const { quizId } = await params;
  if (!/^\d{1,18}$/.test(String(quizId || ''))) notFound();

  const result = await query(
    `select q.id, q.slug, q.title, q.description, q.duration_seconds, q.status,
            count(a.id)::int as attempt_count
     from raynovation_quizzes q
     left join raynovation_quiz_attempts a on a.quiz_id = q.id
     where q.id = $1
     group by q.id limit 1`,
    [quizId],
  );
  const quiz = result.rows[0];
  if (!quiz) notFound();
  if (quiz.status !== 'draft' || quiz.attempt_count > 0) {
    redirect('/admin/raynovation-quizzes?notice=cannot-edit');
  }

  return (
    <div className="ra-quiz-page ra-quiz-editor-page">
      <header className="ra-quiz-page-heading">
        <div>
          <p className="ra-quiz-eyebrow">Raynovation 1.0 <span aria-hidden="true">/</span> Quiz library</p>
          <h1>Edit quiz</h1>
          <p>Update the quiz details or replace its question bank before it is published.</p>
        </div>
        <Link className="btn btn-secondary" href="/admin/raynovation-quizzes">Back to quizzes</Link>
      </header>
      <QuizDraftForm quiz={quiz} />
    </div>
  );
}
