'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { hashAdminInvitationToken } from '@/lib/admin-invitations';
import { pool, query } from '@/lib/db';
import { sendRaynovationTrainerInvitationEmail } from '@/lib/email';

function result(status) {
  redirect('/admin/raynovation/trainers?status=' + encodeURIComponent(status));
}

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export async function inviteRaynovationTrainerAction(formData) {
  const session = await requireAdmin();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const trackKey = String(formData.get('track_key') || '').trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) result('invalid-email');

  let track;
  try {
    const trackResult = await query('select key, label from raynovation_tracks where key = $1 and is_active', [trackKey]);
    track = trackResult.rows[0];
    if (!track) result('invalid-track');
    const existing = await query(`
      select 1 from admin_users where email = $1
      union all select 1 from raynovation_trainers where email = $1 limit 1
    `, [email]);
    if (existing.rows[0]) result('already-active');
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Raynovation trainer invite validation failed', error);
    result('invite-failed');
  }

  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashAdminInvitationToken(token);
  const inviterEmail = session.user.email.trim().toLowerCase();
  try {
    await query(`
      insert into admin_invitations
        (email, token_hash, invited_by_email, created_at, expires_at, accepted_at, revoked_at, access_type, track_key)
      values ($1, $2, $3, now(), now() + interval '7 days', null, null, 'trainer', $4)
      on conflict (email) do update set
        token_hash = excluded.token_hash,
        invited_by_email = excluded.invited_by_email,
        created_at = now(), expires_at = excluded.expires_at,
        accepted_at = null, revoked_at = null,
        access_type = 'trainer', track_key = excluded.track_key
    `, [email, tokenHash, inviterEmail, track.key]);
    await sendRaynovationTrainerInvitationEmail({
      email, inviterName: session.user.name, trackLabel: track.label,
      inviteUrl: `${siteUrl()}/trainer/invite/${token}`,
    });
  } catch (error) {
    await query('delete from admin_invitations where email = $1 and token_hash = $2', [email, tokenHash]).catch(() => {});
    console.error('Raynovation trainer invitation failed', error);
    result('email-failed');
  }

  revalidatePath('/admin/raynovation/trainers');
  result('invited');
}

export async function removeRaynovationTrainerAction(formData) {
  await requireAdmin();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (!email || email.length > 254) result('invalid-email');

  const client = await pool.connect();
  let removed = false;
  try {
    await client.query('begin');
    const trainer = await client.query(
      'select user_id from raynovation_trainers where email = $1 for update', [email],
    );
    const userId = trainer.rows[0]?.user_id;
    if (userId) {
      await client.query('delete from "session" where "userId" = $1', [userId]);
      await client.query('delete from raynovation_trainers where user_id = $1', [userId]);
      removed = true;
    }
    await client.query(`update admin_invitations set revoked_at = now()
      where email = $1 and access_type = 'trainer' and accepted_at is null and revoked_at is null`, [email]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation trainer access could not be removed', error);
    result('remove-failed');
  } finally {
    client.release();
  }
  revalidatePath('/admin/raynovation/trainers');
  revalidatePath('/trainer');
  result(removed ? 'trainer-removed' : 'trainer-not-found');
}
