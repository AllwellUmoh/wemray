import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionCookie } from 'better-auth/cookies';
import { auth } from '@/lib/auth';
import { getAdminSession } from '@/lib/admin-auth';
import { query } from '@/lib/db';

export async function getTrainerSession() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;

  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user?.id || !session.user.email) return null;
    const result = await query(`
      select tt.track_key, rt.label as track_label
      from raynovation_trainers t
      join raynovation_trainer_tracks tt on tt.trainer_user_id = t.user_id
      join raynovation_tracks rt on rt.key = tt.track_key and rt.is_active
      where t.user_id = $1 and t.email = $2
      order by rt.sort_order, rt.label
    `, [session.user.id, session.user.email.trim().toLowerCase()]);
    if (!result.rows.length) return null;
    const tracks = result.rows;
    return { ...session, tracks, trackKeys: tracks.map((track) => track.track_key) };
  } catch (error) {
    console.error('Raynovation trainer session check failed', error);
    return null;
  }
}

export async function requireTrainer() {
  const session = await getTrainerSession();
  if (!session) redirect('/trainer/login');
  return session;
}

export async function requireRaynovationStaff() {
  const admin = await getAdminSession();
  if (admin) return { kind: 'admin', user: admin.user, session: admin, trackKeys: null };
  const trainer = await getTrainerSession();
  if (trainer) return { kind: 'trainer', user: trainer.user, session: trainer, trackKeys: trainer.trackKeys };
  redirect('/trainer/login');
}

export function canManageRaynovationTrack(staff, trackKey) {
  return staff?.kind === 'admin' || (staff?.kind === 'trainer' && staff.trackKeys.includes(trackKey));
}

export function trainerPath(staff, adminPath) {
  return staff?.kind === 'trainer' ? adminPath.replace(/^\/admin\/raynovation/, '/trainer') : adminPath;
}
