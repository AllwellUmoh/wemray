import Link from 'next/link';
import QuizDraftForm from '../QuizDraftForm';

export const metadata = {
  title: 'Create quiz | Wemray Admin',
  robots: { index: false, follow: false },
};

export default function NewRaynovationQuizPage() {
  return (
    <div className="ra-quiz-page ra-quiz-editor-page">
      <header className="ra-quiz-page-heading">
        <div>
          <p className="ra-quiz-eyebrow">Raynovation 1.0 <span aria-hidden="true">/</span> Quiz library</p>
          <h1>Create a quiz</h1>
          <p>Add quiz details and upload the full question bank. Each student gets a fresh randomized set of 30 questions and 20 minutes to complete it.</p>
        </div>
        <Link className="btn btn-secondary" href="/admin/raynovation-quizzes">Back to quizzes</Link>
      </header>
      <QuizDraftForm />
    </div>
  );
}
