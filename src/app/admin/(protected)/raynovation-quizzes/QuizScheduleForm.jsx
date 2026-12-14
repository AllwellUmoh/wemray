'use client';

import { publishRaynovationQuiz } from './actions';
import QuizScheduleFields from './QuizScheduleFields';

export default function QuizScheduleForm({ quizId, title, opensAt, closesAt }) {
  return (
    <form action={publishRaynovationQuiz} onSubmit={(event) => {
      if (!window.confirm(`Update the open and stop times for “${title}”? Saving this schedule enables the quiz during that window.`)) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="quizId" value={quizId} />
      <QuizScheduleFields opensAt={opensAt} closesAt={closesAt} />
      <button className="btn btn-secondary" type="submit">Save schedule and enable</button>
    </form>
  );
}
