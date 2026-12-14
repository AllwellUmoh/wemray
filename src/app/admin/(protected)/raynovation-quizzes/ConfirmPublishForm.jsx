'use client';

import { publishRaynovationQuiz } from './actions';

export default function ConfirmPublishForm({ quizId, title }) {
  return (
    <form action={publishRaynovationQuiz} onSubmit={(event) => {
      if (!window.confirm(`Publish “${title}” now? Signed-in Raynovation students will be able to start their one timed attempt.`)) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="quizId" value={quizId} />
      <button className="btn btn-primary" type="submit">Publish quiz</button>
      <p className="ra-quiz-publish-help">Publishing allows every signed-in Raynovation applicant to start one timed attempt.</p>
    </form>
  );
}
