import Link from 'next/link';
import { isSuperAdmin, requireAdmin } from '@/lib/admin-auth';
import { SUPER_ADMIN_EMAIL } from '@/lib/admin-emails';
import { query } from '@/lib/db';
import {
  inviteAdminAction,
  revokeAdminAccessAction,
  revokeAdminInvitationAction,
} from './actions';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Administrators | Wemray Admin',
  robots: { index: false, follow: false },
};

const dateFormatter = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' });

function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : 'Bootstrap account';
}

export default async function AdminTeamPage({ searchParams }) {
  const session = await requireAdmin();
  const canManageAdmins = isSuperAdmin(session);
  const params = await searchParams;
  const [membersResult, invitationsResult] = await Promise.all([
    query('select email, created_at from admin_users order by created_at asc nulls first, email asc'),
    query(
      `select email, invited_by_email, expires_at
       from admin_invitations
       where accepted_at is null and revoked_at is null and expires_at > now()
         and access_type = 'admin'
         and invited_by_email = $1
       order by created_at desc`,
      [SUPER_ADMIN_EMAIL],
    ),
  ]);

  const members = new Map(
    [[SUPER_ADMIN_EMAIL, { email: SUPER_ADMIN_EMAIL, created_at: null }]],
  );
  for (const member of membersResult.rows) members.set(member.email, member);
  const status = typeof params?.status === 'string' ? params.status : '';

  return (
    <>
      <div className="admin-top">
        <div>
          <p className="admin-crumbs"><Link href="/admin">Admin</Link> / Team</p>
          <h1>Administrators</h1>
          <p>Invite trusted teammates to manage the Wemray workspace.</p>
        </div>
        <span className="admin-user">{members.size} active</span>
      </div>

      {status === 'invited' ? <p className="admin-notice ok">Invitation sent. It expires in 7 days.</p> : null}
      {status === 'already-admin' ? <p className="admin-notice bad">That email already has administrator or Raynovation trainer access.</p> : null}
      {status === 'invalid-email' ? <p className="admin-notice bad">Enter a valid email address.</p> : null}
      {status === 'email-failed' ? <p className="admin-notice bad">We could not deliver that invitation. Please check the email settings and try again.</p> : null}
      {status === 'invite-failed' ? <p className="admin-notice bad">We could not create the invitation. Please try again.</p> : null}
      {status === 'admin-removed' ? <p className="admin-notice ok">Administrator access was removed, and their active sessions were signed out.</p> : null}
      {status === 'invitation-revoked' ? <p className="admin-notice ok">The pending invitation was revoked.</p> : null}
      {status === 'member-not-found' || status === 'invitation-not-found' ? <p className="admin-notice bad">That administrator or invitation could not be found.</p> : null}
      {status === 'invalid-member' ? <p className="admin-notice bad">That administrator action is not valid.</p> : null}
      {status === 'remove-failed' ? <p className="admin-notice bad">We could not update administrator access. Please try again.</p> : null}

      {canManageAdmins ? (
        <section className="admin-card admin-team-invite">
          <div className="admin-card-head">
            <div>
              <h2>Invite an administrator</h2>
              <p>Only the Wemray super admin can invite or remove administrators.</p>
            </div>
          </div>
          <form action={inviteAdminAction} className="admin-team-invite-form">
            <label className="admin-field">
              Email address
              <input name="email" type="email" autoComplete="email" maxLength={254} placeholder="name@wemray.com" required />
            </label>
            <button className="admin-button admin-button-primary" type="submit">Send invitation</button>
          </form>
        </section>
      ) : (
        <p className="admin-notice">You have administrator access. Only {SUPER_ADMIN_EMAIL} can invite or remove administrators.</p>
      )}

      <section className="admin-card">
        <div className="admin-card-head"><h2>Active administrators</h2></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Email</th><th>Role</th><th>Access since</th>{canManageAdmins ? <th>Actions</th> : null}</tr></thead>
            <tbody>
              {[...members.values()].map((member) => (
                <tr key={member.email}>
                  <td>{member.email}</td>
                  <td>{member.email === SUPER_ADMIN_EMAIL ? 'Super admin' : 'Administrator'}</td>
                  <td>{formatDate(member.created_at)}</td>
                  {canManageAdmins ? (
                    <td>
                      {member.email === SUPER_ADMIN_EMAIL ? <span className="admin-muted">Protected</span> : (
                        <form action={revokeAdminAccessAction}>
                          <input type="hidden" name="email" value={member.email} />
                          <button className="admin-button admin-button-danger" type="submit">Remove access</button>
                        </form>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {invitationsResult.rows.length ? (
        <section className="admin-card">
          <div className="admin-card-head"><h2>Pending invitations</h2></div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Email</th><th>Invited by</th><th>Expires</th>{canManageAdmins ? <th>Actions</th> : null}</tr></thead>
              <tbody>
                {invitationsResult.rows.map((invitation) => (
                  <tr key={invitation.email}>
                    <td>{invitation.email}</td>
                    <td>{invitation.invited_by_email}</td>
                    <td>{formatDate(invitation.expires_at)}</td>
                    {canManageAdmins ? (
                      <td>
                        <form action={revokeAdminInvitationAction}>
                          <input type="hidden" name="email" value={invitation.email} />
                          <button className="admin-button admin-button-danger" type="submit">Revoke invitation</button>
                        </form>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
