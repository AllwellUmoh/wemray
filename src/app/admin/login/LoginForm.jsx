'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { authClient } from '@/lib/auth-client';

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('wemraytechnology@gmail.com');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (status === 'submitting') return;

    setStatus('submitting');
    setError('');

    let authError;
    try {
      ({ error: authError } = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
        callbackURL: '/admin',
      }));
    } catch {
      authError = true;
    }

    if (authError) {
      setStatus('error');
      setError('We could not sign you in. Check your email and password, then try again.');
      return;
    }

    setStatus('success');
    router.replace('/admin');
    router.refresh();
  };

  return (
    <div className="admin-login-card">
      <div className="admin-login-brand">
        <img src="/logo.png" alt="" />
        WEMRAY
      </div>
      <h1>Admin sign in.</h1>
      <p>Sign in with your approved Wemray admin email and password.</p>
      <form className="admin-login-form" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            placeholder="name@wemray.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <Button variant="pur" type="submit" disabled={status === 'submitting' || status === 'success'}>
          {status === 'submitting' ? 'Signing in…' : status === 'success' ? 'Signed in…' : 'Sign in'}
        </Button>
      </form>
      {error ? <p className="admin-notice bad">{error}</p> : null}
      <p className="admin-login-note">Only approved administrator accounts can sign in.</p>
      <p className="admin-login-note">
        <Link href="/">Return to the website</Link>
      </p>
    </div>
  );
}

