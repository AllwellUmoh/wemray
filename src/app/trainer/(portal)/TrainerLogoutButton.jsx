'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function TrainerLogoutButton() {
  const router = useRouter();
  async function logout() {
    await authClient.signOut();
    router.replace('/trainer/login');
    router.refresh();
  }
  return <button className="trainer-logout" type="button" onClick={logout}>Sign out</button>;
}
