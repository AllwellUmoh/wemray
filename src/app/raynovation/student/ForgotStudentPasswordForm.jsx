'use client';

import { useActionState } from 'react';
import { requestStudentPasswordResetAction } from './actions';

export default function ForgotStudentPasswordForm() {
  const [state, formAction, pending] = useActionState(requestStudentPasswordResetAction, null);
  if (state?.sent) {
    return <p className="ryst-alert ryst-alert-success" role="status">If an eligible Raynovation student account uses that email, a password reset link will arrive shortly. Please check your inbox and spam folder.</p>;
  }

  return (
    <form action={formAction} className="ryst-form">
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <button className="ryst-primary-button" type="submit" disabled={pending}>{pending ? 'Sending link…' : 'Send reset link'}</button>
    </form>
  );
}
