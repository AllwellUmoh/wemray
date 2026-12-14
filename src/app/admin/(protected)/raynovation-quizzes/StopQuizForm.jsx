'use client';

import { closeRaynovationQuiz } from './actions';

export default function StopQuizForm({ quizId }) {
  return (
    <form action={closeRaynovationQuiz} onSubmit={(event) => {
      if (!window.confirm('Stop the quiz now? Students who have already started can finish their timed attempt.')) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="quizId" value={quizId} />
      <button className="btn btn-secondary" type="submit">Stop quiz now</button>
    </form>
  );
}
