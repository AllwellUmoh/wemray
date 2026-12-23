'use server';

import { randomBytes, randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { hashPassword } from 'better-auth/crypto';
import { redirect } from 'next/navigation';
import { SUPER_ADMIN_EMAIL } from '@/lib/admin-emails';
import { requireAdmin, requireSuperAdmin } from '@/lib/admin-auth';
import { hashAdminInvitationToken } from '@/lib/admin-invitations';
import { pool, query } from '@/lib/db';
import { sendAdminInvitationEmail } from '@/lib/email';

function teamRedirect(status) {
  redirect(`/admin/team?status=${status}`);
}

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

export async function inviteAdminAction(formData) {
  const session = await requireSuperAdmin();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    teamRedirect('invalid-email');
  }
  if (email === SUPER_ADMIN_EMAIL) teamRedirect('already-admin');

  let inviteStatus = 'invited';
  try {
    const existing = await query(`select 1 from admin_users where email = $1
      union all select 1 from raynovation_trainers where email = $1 limit 1`, [email]);
    if (existing.rows[0]) {
      inviteStatus = 'already-admin';
    } else {
      const token = randomBytes(32).toString('base64url');
      const tokenHash = hashAdminInvitationToken(token);
      await query(
        `insert into admin_invitations
           (email, token_hash, invited_by_email, created_at, expires_at, accepted_at, revoked_at, access_type, track_key)
         values ($1, $2, $3, now(), now() + interval '7 days', null, null, 'admin', null)
         on conflict (email) do update
         set token_hash = excluded.token_hash,
             invited_by_email = excluded.invited_by_email,
             access_type = 'admin', track_key = null,
             created_at = now(),
             expires_at = excluded.expires_at,
             accepted_at = null,
             revoked_at = null`,
        [email, tokenHash, session.user.email.trim().toLowerCase()],
      );

      try {
        await sendAdminInvitationEmail({
          email,
          inviterName: session.user.name,
          inviteUrl: `${siteUrl()}/admin/invite/${token}`,
        });
      } catch (error) {
        await query('delete from admin_invitations where email = $1 and token_hash = $2', [email, tokenHash]).catch(() => {});
        console.error('Admin invitation email failed', error);
        inviteStatus = 'email-failed';
      }
    }
  } catch (error) {
    console.error('Admin invitation could not be created', error);
    inviteStatus = 'invite-failed';
  }

  teamRedirect(inviteStatus);
}

export async function revokeAdminAccessAction(formData) {
  await requireSuperAdmin();

  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === SUPER_ADMIN_EMAIL) {
    teamRedirect('invalid-member');
  }

  const client = await pool.connect();
  let removed = false;
  try {
    await client.query('begin');
    const member = await client.query(
      'select user_id from admin_users where email = $1 and email <> $2 for update',
      [email, SUPER_ADMIN_EMAIL],
    );
    const userId = member.rows[0]?.user_id;
    if (userId) {
      await client.query('delete from "session" where "userId" = $1', [userId]);
      await client.query('delete from admin_users where user_id = $1', [userId]);
      removed = true;
    }
    await client.query(
      `update admin_invitations set revoked_at = now()
       where email = $1 and access_type = 'admin' and accepted_at is null and revoked_at is null`,
      [email],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Admin access could not be revoked', error);
    teamRedirect('remove-failed');
  } finally {
    client.release();
  }

  revalidatePath('/admin/team');
  teamRedirect(removed ? 'admin-removed' : 'member-not-found');
}

export async function revokeAdminInvitationAction(formData) {
  await requireSuperAdmin();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) teamRedirect('invalid-member');

  try {
    const result = await query(
      `update admin_invitations set revoked_at = now()
       where email = $1 and access_type = 'admin' and accepted_at is null and revoked_at is null
       returning email`,
      [email],
    );
    revalidatePath('/admin/team');
    teamRedirect(result.rows[0] ? 'invitation-revoked' : 'invitation-not-found');
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Admin invitation could not be revoked', error);
    teamRedirect('remove-failed');
  }
}

export async function acceptAdminInvitationAction(_previousState, formData) {
  const token = String(formData.get('token') || '');
  const tokenHash = hashAdminInvitationToken(token);
  const name = String(formData.get('name') || '').trim().slice(0, 100);
  const password = String(formData.get('password') || '');
  const passwordConfirmation = String(formData.get('password_confirmation') || '');

  if (!tokenHash) return { error: 'This invitation link is invalid or has expired. Ask an administrator to send a new one.' };
  if (name.length < 2) return { error: 'Enter your name to continue.' };
  if (password.length < 10 || password.length > 128) return { error: 'Choose a password between 10 and 128 characters.' };
  if (password !== passwordConfirmation) return { error: 'The passwords do not match.' };

  let invitedAccessType = 'admin';
  try {
    const activeInvitation = await query(
      `select access_type, track_key from admin_invitations
       where token_hash = $1 and accepted_at is null and revoked_at is null and expires_at > now()
         and (access_type = 'trainer' or (access_type = 'admin' and invited_by_email = $2))
       limit 1`,
      [tokenHash, SUPER_ADMIN_EMAIL],
    );
    if (!activeInvitation.rows[0]) {
      return { error: 'This invitation link is invalid or has expired. Ask an administrator to send a new one.' };
    }
    invitedAccessType = activeInvitation.rows[0].access_type;
    if (invitedAccessType === 'trainer') {
      const track = await query('select 1 from raynovation_tracks where key = $1 and is_active', [activeInvitation.rows[0].track_key]);
      if (!track.rows[0]) return { error: 'This trainer track is no longer active. Ask an administrator to send a new invitation.' };
    }
  } catch (error) {
    console.error('Could not check an admin invitation', error);
    return { error: 'We could not check this invitation. Please try again.' };
  }

  let passwordHash;
  try {
    passwordHash = await hashPassword(password);
  } catch (error) {
    console.error('Could not hash an invited admin password', error);
    return { error: 'We could not set up your password. Please try again.' };
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('begin');
    const invitationResult = await client.query(
      `select email, invited_by_email, access_type, track_key
       from admin_invitations
       where token_hash = $1
         and accepted_at is null
         and revoked_at is null
         and expires_at > now()
         and access_type in ('admin', 'trainer')
         and (access_type <> 'admin' or invited_by_email = $2)
       for update`,
      [tokenHash, SUPER_ADMIN_EMAIL],
    );
    const invitation = invitationResult.rows[0];
    if (!invitation) {
      await client.query('rollback');
      return { error: 'This invitation link is invalid or has expired. Ask an administrator to send a new one.' };
    }
    invitedAccessType = invitation.access_type || 'admin';

    const existingMember = await client.query(
      `select 1 from admin_users where email = $1
       union all select 1 from raynovation_trainers where email = $1 limit 1`,
      [invitation.email],
    );
    if (existingMember.rows[0]) {
      await client.query('rollback');
      return { error: 'This email already has an active Wemray or Raynovation account. Sign in instead.' };
    }

    if (invitation.access_type === 'trainer') {
      const validTrack = await client.query('select 1 from raynovation_tracks where key = $1 and is_active', [invitation.track_key]);
      if (!validTrack.rows[0]) {
        await client.query('rollback');
        return { error: 'This trainer track is no longer active. Ask an administrator to send a new invitation.' };
      }
    }

    const existingUser = await client.query(
      'select id from "user" where lower(email) = $1 limit 1 for update',
      [invitation.email],
    );
    let userId = existingUser.rows[0]?.id;
    if (userId) {
      await client.query(
        `update "user"
         set name = $2, email = $3, "emailVerified" = true, "updatedAt" = now()
         where id = $1`,
        [userId, name, invitation.email],
      );
    } else {
      userId = randomUUID();
      await client.query(
        `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
         values ($1, $2, $3, true, now(), now())`,
        [userId, name, invitation.email],
      );
    }

    const credentialAccount = await client.query(
      `select id from "account"
       where "userId" = $1 and "providerId" = 'credential'
       order by "createdAt" asc limit 1 for update`,
      [userId],
    );
    if (credentialAccount.rows[0]) {
      await client.query(
        `update "account"
         set "accountId" = $2, password = $3, "updatedAt" = now()
         where id = $1`,
        [credentialAccount.rows[0].id, userId, passwordHash],
      );
    } else {
      await client.query(
        `insert into "account"
           (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         values ($1, $2, 'credential', $2, $3, now(), now())`,
        [randomUUID(), userId, passwordHash],
      );
    }

    await client.query('delete from "session" where "userId" = $1', [userId]);
    if (invitation.access_type === 'trainer') {
      await client.query(
        `insert into raynovation_trainers (user_id, email, invited_by_email) values ($1, $2, $3)`,
        [userId, invitation.email, invitation.invited_by_email],
      );
      await client.query(
        `insert into raynovation_trainer_tracks (trainer_user_id, track_key) values ($1, $2)`,
        [userId, invitation.track_key],
      );
    } else {
      await client.query(
        `insert into admin_users (user_id, email, invited_by_email) values ($1, $2, $3)`,
        [userId, invitation.email, invitation.invited_by_email],
      );
    }
    await client.query(
      `update admin_invitations set accepted_at = now()
       where email = $1 and token_hash = $2`,
      [invitation.email, tokenHash],
    );
    await client.query('commit');
  } catch (error) {
    if (client) await client.query('rollback').catch(() => {});
    console.error('Admin invitation acceptance failed', error);
    return { error: 'We could not activate your account. Please try again or ask for a new invitation.' };
  } finally {
    client?.release();
  }

  redirect(invitedAccessType === 'trainer' ? '/trainer/login?invited=1' : '/admin/login?invited=1');
}
