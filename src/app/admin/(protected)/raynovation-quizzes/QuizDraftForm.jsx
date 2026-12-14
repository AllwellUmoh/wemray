import Link from 'next/link';
import { saveRaynovationQuiz } from './actions';

export default function QuizDraftForm({ quiz = null }) {
  return (
    <section className="admin-card ra-quiz-import-card">
      <h2>{quiz ? 'Edit draft question set' : 'Create a quiz draft'}</h2>
      <p>Import a JSON file with exactly 60 questions, balanced across all four subjects and question types. Published quizzes and quizzes with attempts are locked.</p>
      <div className="ra-quiz-template-links">
        <Link className="btn btn-secondary" href="/admin/raynovation-quizzes/export/starter">Download starter JSON</Link>
        {quiz ? <Link className="btn btn-secondary" href={`/admin/raynovation-quizzes/export/${quiz.id}`}>Download this quiz JSON</Link> : null}
      </div>
      <form action={saveRaynovationQuiz} className="ra-quiz-import-form">
        {quiz ? <input type="hidden" name="quizId" value={quiz.id} /> : null}
        <label>Quiz title
          <input name="title" required maxLength={120} defaultValue={quiz?.title || ''} />
        </label>
        <label>URL slug
          <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} defaultValue={quiz?.slug || ''} />
        </label>
        <label>Time limit in minutes
          <input name="durationMinutes" type="number" required min="1" max="120" step="1" defaultValue={quiz ? Math.floor(quiz.duration_seconds / 60) : 20} />
        </label>
        <label className="ra-quiz-import-full">Description
          <textarea name="description" rows="3" maxLength={2000} defaultValue={quiz?.description || ''} />
        </label>
        <label className="ra-quiz-import-full">Question JSON file
          <input name="questionFile" type="file" accept=".json,application/json" required />
        </label>
        <button className="btn btn-primary" type="submit">{quiz ? 'Save draft revision' : 'Create quiz draft'}</button>
      </form>
      {quiz ? <p className="ra-quiz-publish-help">Saving replaces this draft’s question set and increments its revision. This is disabled after the quiz is published or anyone starts an attempt.</p> : null}
    </section>
  );
}
