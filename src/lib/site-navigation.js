import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { query } from '@/lib/db';
import { SUPER_ADMIN_EMAIL } from '@/lib/admin-emails';
import { RAYNOVATION_ORIGIN } from '@/lib/raynovation/site-url';

export async function getSiteNavigationAccount() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;

  let session;
  try {
    session = await auth.api.getSession({ headers: requestHeaders });
  } catch (error) {
    console.error('Site navigation session check failed', error);
    return null;
  }

  const userId = session?.user?.id;
  const email = session?.user?.email?.trim().toLowerCase();
  if (!userId || !email) return null;

  if (email === SUPER_ADMIN_EMAIL) {
    return { href: 'https://www.wemray.com/admin', label: 'Admin Dashboard' };
  }

  try {
    const admin = await query(
      'select 1 from admin_users where user_id = $1 and email = $2 limit 1',
      [userId, email],
    );
    if (admin.rows[0]) return { href: 'https://www.wemray.com/admin', label: 'Admin Dashboard' };

    const student = await query(
      'select 1 from raynovation_students where user_id = $1 and email = $2 limit 1',
      [userId, email],
    );
    if (student.rows[0]) {
      return { href: `${RAYNOVATION_ORIGIN}/student`, label: 'Dashboard' };
    }
  } catch (error) {
    console.error('Site navigation role check failed', error);
  }

  // Keep authenticated sessions out of the guest contact CTA, including if a
  // membership lookup is temporarily unavailable.
  return { href: `${RAYNOVATION_ORIGIN}/student`, label: 'Dashboard' };
}
