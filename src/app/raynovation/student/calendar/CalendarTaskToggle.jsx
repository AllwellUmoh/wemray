'use client';

import { useActionState } from 'react';
import { toggleCalendarTaskAction } from '../tasks/actions';

export default function CalendarTaskToggle({ activity }) {
  const [state, action, pending] = useActionState(toggleCalendarTaskAction, null);
  const completed = state?.completed ?? activity.completed;
  if (activity.status !== 'published' || !activity.is_open || activity.submission_mode !== 'complete' || activity.kind === 'quiz') return null;
  return <form className="rl-calendar-check" action={action}>
    <input type="hidden" name="task_id" value={activity.id} />
    <label><input type="checkbox" name="completed" value="yes" checked={completed} disabled={pending}
      onChange={(event) => event.currentTarget.form?.requestSubmit()} /> Done</label>
    {state?.error ? <span role="alert">{state.error}</span> : null}
  </form>;
}
