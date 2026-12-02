import { createHash } from 'node:crypto';
import { query } from './db';

export function hashAdminInvitationToken(token) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(token || ''))) return null;
  return createHash('sha256').update(token).digest('hex');
}

export async function getActiveAdminInvitation(token) {
  const tokenHash = hashAdminInvitationToken(token);
  if (!tokenHash) return null;

  const result = await query(
    `select email, invited_by_email, expires_at
     from admin_invitations
     where token_hash = $1
       and accepted_at is null
       and revoked_at is null
       and expires_at > now()
     limit 1`,
    [tokenHash],
  );

  return result.rows[0] || null;
}
