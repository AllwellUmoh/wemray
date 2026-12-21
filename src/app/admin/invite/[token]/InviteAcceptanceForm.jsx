'use client';

import { useActionState } from 'react';
import { acceptAdminInvitationAction } from '@/app/admin/(protected)/team/actions';
import PasswordInput from '@/components/PasswordInput';

export default function InviteAcceptanceForm({ token, email }) {
  const [state, formAction, pending] = useActionState(acceptAdminInvitationAction, null);

  return (
    <form action={formAction} className="admin-login-form">
      <input type="hidden" name="token" value={token} />
      <label>
        Email address
        <input type="email" value={email} autoComplete="email" readOnly />
      </label>
      <label>
        Your name
        <input name="name" type="text" autoComplete="name" minLength={2} maxLength={100} required />
      </label>
      <PasswordInput label="Create a password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      <PasswordInput label="Confirm password" name="password_confirmation" autoComplete="new-password" minLength={10} maxLength={128} required />
      <button className="admin-button admin-button-primary admin-invite-submit" type="submit" disabled={pending}>
        {pending ? 'Activating account…' : 'Set password and continue'}
      </button>
      {state?.error ? <p className="admin-notice bad" role="alert">{state.error}</p> : null}
    </form>
  );
}
