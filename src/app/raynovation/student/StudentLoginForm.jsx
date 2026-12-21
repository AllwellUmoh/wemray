'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import PasswordInput from '@/components/PasswordInput';

export default function StudentLoginForm({ passwordReset = false, callbackURL = '/student' }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
        callbackURL,
      });
      if (result.error) {
        setError('We could not sign you in. Check your email and password, then try again.');
        setBusy(false);
        return;
      }
      await fetch('/api/raynovation/student-login', { method: 'POST' }).catch(() => null);
      router.replace(callbackURL);
      router.refresh();
    } catch {
      setError('We could not sign you in. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <div className="ryst-auth-card">
      <span className="ryst-eyebrow">YOUR RAYNOVATION JOURNEY</span>
      <h1>Welcome back.</h1>
      <p>Sign in to see your selected training track and application update.</p>
      {passwordReset ? <p className="ryst-alert ryst-alert-success" role="status">Your password has been updated. You can sign in now.</p> : null}
      <form onSubmit={submit} className="ryst-form">
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <PasswordInput label="Password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} />
        {error ? <p className="ryst-alert" role="alert">{error}</p> : null}
        <button className="ryst-primary-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</button>
      </form>
      <Link className="ryst-auth-subtle-link" href="/student/forgot-password">Forgot your password?</Link>
      <p className="ryst-auth-footnote">Use the email address you entered on your application. New applicants receive a temporary password by email.</p>
    </div>
  );
}
