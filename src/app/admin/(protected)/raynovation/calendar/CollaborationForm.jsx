'use client';

import { useActionState } from 'react';
import { createCollaborationAction } from './actions';

export default function CollaborationForm({ cohortId, exists }) {
  const [state, action, pending] = useActionState(createCollaborationAction, null);
  return <form className="rl-form" action={action}>
    <input type="hidden" name="cohort_id" value={cohortId} />
    <button className="rl-button" type="submit" disabled={pending}>
      {pending ? 'Preparing teams…' : exists ? 'Pair new students' : 'Create project and pair students'}
    </button>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    {state?.success ? <p className="rl-success" role="status">
      {state.groups} new teams formed. {state.waiting ? 'One student is waiting for another student.' : 'No students are waiting.'}
    </p> : null}
  </form>;
}
