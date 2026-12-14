'use client';

import { publishRaynovationQuiz } from './actions';
import QuizScheduleFields from './QuizScheduleFields';

export default function ConfirmPublishForm({ quizId, title }) {
  return (
    <form action={publishRaynovationQuiz} onSubmit={(event) => {
      if (!window.confirm(`Save the schedule for “${title}”? The quiz will open and stop accepting new attempts at the selected Nigeria times.`)) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="quizId" value={quizId} />
      <QuizScheduleFields />
      <button className="btn btn-primary" type="submit">Schedule and publish quiz</button>
      <p className="ra-quiz-publish-help">Students can start one timed attempt during the scheduled window.</p>
    </form>
  );
}
