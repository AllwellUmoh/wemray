'use client';

import { useActionState } from 'react';
import PasswordInput from '@/components/PasswordInput';
import { resetStudentPasswordAction } from './actions';

export default function ResetStudentPasswordForm({ token }) {
  const [state, formAction, pending] = useActionState(resetStudentPasswordAction, null);

  return (
    <form action={formAction} className="ryst-form">
      <input type="hidden" name="token" value={token} />
      <PasswordInput label="New password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      <PasswordInput label="Confirm new password" name="password_confirmation" autoComplete="new-password" minLength={10} maxLength={128} required />
      <p className="ryst-form-hint">Use at least 10 characters.</p>
      {state?.error ? <p className="ryst-alert" role="alert">{state.error}</p> : null}
      <button className="ryst-primary-button" type="submit" disabled={pending}>{pending ? 'Updating password…' : 'Update password'}</button>
    </form>
  );
}
