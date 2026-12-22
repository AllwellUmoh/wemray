'use client';

import { useActionState } from 'react';
import { submitLearningQuizAction } from './actions';

export default function LearningQuizForm({ taskId, questions }) {
  const [state, action, pending] = useActionState(submitLearningQuizAction, null);
  return <form className="rl-student-form" action={action}>
    <input type="hidden" name="task_id" value={taskId} />
    {questions.map((item, index) => <fieldset className="rl-quiz-question" key={index}>
      <legend>{index + 1}. {item.question}</legend>
      {item.options.map((option, optionIndex) => <label key={optionIndex}>
        <input type="radio" name={'answer_' + index} value={optionIndex} required /> {option}
      </label>)}
    </fieldset>)}
    {state?.error ? <p className="rl-task-error" role="alert">{state.error}</p> : null}
    <button className="rl-join-button" disabled={pending}>{pending ? 'Submitting…' : 'Submit quiz'}</button>
  </form>;
}
