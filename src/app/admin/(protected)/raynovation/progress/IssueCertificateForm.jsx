'use client';

import { useActionState } from 'react';
import { issueCertificateAction } from './actions';

export default function IssueCertificateForm({ cohortId, studentId }) {
  const [state, action, pending] = useActionState(issueCertificateAction, null);
  return <form action={action} className="rl-form">
    <input type="hidden" name="cohort_id" value={cohortId} />
    <input type="hidden" name="student_id" value={studentId} />
    <button className="rl-button" disabled={pending || Boolean(state?.reference)}>{pending ? 'Issuing…' : state?.reference ? 'Issued' : 'Issue certificate'}</button>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    {state?.reference ? <p className="rl-success" role="status">Certificate issued.</p> : null}
  </form>;
}
