'use client';

import { useActionState, useState } from 'react';
import { completeLearningActivityAction, submitLearningWorkAction } from './actions';

export function CompletionForm({ taskId, completed, video = false }) {
  const [state, action, pending] = useActionState(completeLearningActivityAction, null);
  return <form className="rl-student-form" action={action}>
    <input type="hidden" name="task_id" value={taskId} />
    <input type="hidden" name="completed" value={completed ? 'no' : 'yes'} />
    {video && !completed ? <label><span>Short reflection (optional)</span><textarea name="reflection" rows={3} maxLength={2000}
      placeholder="What is one idea you can apply?" /></label> : null}
    {state?.error ? <p className="rl-task-error" role="alert">{state.error}</p> : null}
    <button className="rl-join-button" disabled={pending}>{pending ? 'Saving…' : completed ? 'Mark as not completed' : 'Mark activity complete'}</button>
  </form>;
}

export function SubmissionForm({ taskId, previous = null }) {
  const [state, action, pending] = useActionState(submitLearningWorkAction, null);
  const [response, setResponse] = useState(previous?.response_text || '');
  const [url, setUrl] = useState(previous?.response_url || '');
  return <form className="rl-student-form" action={action}>
    <input type="hidden" name="task_id" value={taskId} />
    <label><span>Written response</span><textarea name="response_text" rows={6} maxLength={20000}
      value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Write your response here" /></label>
    <label><span>Link to your work</span><input name="response_url" type="url" maxLength={2048}
      value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" /></label>
    <p className="rl-calendar-muted">Add a written response, a link, or both.</p>
    {state?.error ? <p className="rl-task-error" role="alert">{state.error}</p> : null}
    <button className="rl-join-button" disabled={pending}>{pending ? 'Submitting…' : previous ? 'Submit revised work' : 'Submit work'}</button>
  </form>;
}
