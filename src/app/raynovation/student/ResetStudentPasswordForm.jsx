'use client';

import { useActionState } from 'react';
import { resetStudentPasswordAction } from './actions';

export default function ResetStudentPasswordForm({ token }) {
  const [state, formAction, pending] = useActionState(resetStudentPasswordAction, null);

  return (
    <form action={formAction} className="ryst-form">
      <input type="hidden" name="token" value={token} />
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
      <label>Confirm new password<input name="password_confirmation" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
      <p className="ryst-form-hint">Use at least 10 characters.</p>
      {state?.error ? <p className="ryst-alert" role="alert">{state.error}</p> : null}
      <button className="ryst-primary-button" type="submit" disabled={pending}>{pending ? 'Updating password…' : 'Update password'}</button>
    </form>
  );
}
