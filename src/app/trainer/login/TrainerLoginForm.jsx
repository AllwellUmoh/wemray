'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PasswordInput from '@/components/PasswordInput';
import { authClient } from '@/lib/auth-client';

export default function TrainerLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const result = await authClient.signIn.email({ email: email.trim().toLowerCase(), password, callbackURL: '/trainer' });
      if (result.error) throw new Error('invalid');
      router.replace('/trainer');
      router.refresh();
    } catch {
      setPending(false);
      setError('We could not sign you in. Check your email and password, or ask an administrator to invite you as a trainer.');
    }
  }

  return <form className="trainer-login-form" onSubmit={submit}>
    <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
    <PasswordInput label="Password" name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} />
    {error ? <p className="trainer-notice is-error" role="alert">{error}</p> : null}
    <button className="trainer-button" type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in to trainer dashboard'}</button>
  </form>;
}
