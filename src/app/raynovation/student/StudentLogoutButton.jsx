'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function StudentLogoutButton() {
  const router = useRouter();
  return (
    <button className="ryst-logout" type="button" onClick={async () => {
      await authClient.signOut();
      router.replace('/raynovation/student/login');
      router.refresh();
    }}>Sign out</button>
  );
}
