'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/ui/Button';
import PasswordInput from '@/components/PasswordInput';
import { authClient } from '@/lib/auth-client';

export default function LoginForm({ invitationAccepted = false }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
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
        <Image src="/logo.png" alt="" width={36} height={36} />
        WEMRAY
      </div>
      <h1>Admin sign in.</h1>
      <p>Sign in with your approved Wemray admin email and password.</p>
      {invitationAccepted ? <p className="admin-notice ok" role="status">Your administrator account is ready. Sign in with the password you created.</p> : null}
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
        <PasswordInput
            label="Password"
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            maxLength={128}
        />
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

