import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionCookie } from 'better-auth/cookies';
import { auth } from './auth';
import { SUPER_ADMIN_EMAIL } from './admin-emails';
import { query } from './db';

export async function getAdminSession() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;

  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user?.email) return null;
    const email = session.user.email.trim().toLowerCase();
    if (email !== SUPER_ADMIN_EMAIL) {
      const membership = await query(
        'select 1 from admin_users where user_id = $1 and email = $2 limit 1',
        [session.user.id, email],
      );
      if (!membership.rows[0]) return null;
    }
    return session;
  } catch (error) {
    console.error('Admin session check failed', error);
    return null;
  }
}

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  return session;
}

export async function requireSuperAdmin() {
  const session = await requireAdmin();
  if (session.user.email?.trim().toLowerCase() !== SUPER_ADMIN_EMAIL) {
    redirect('/admin');
  }
  return session;
}

export function isSuperAdmin(session) {
  return session?.user?.email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}
