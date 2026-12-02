import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-auth';
import { ADMIN_EMAILS } from '@/lib/admin-emails';
import { query } from '@/lib/db';
import { inviteAdminAction } from './actions';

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
  await requireAdmin();
  const params = await searchParams;
  const [membersResult, invitationsResult] = await Promise.all([
    query('select email, created_at from admin_users order by created_at asc nulls first, email asc'),
    query(
      `select email, invited_by_email, expires_at
       from admin_invitations
       where accepted_at is null and revoked_at is null and expires_at > now()
       order by created_at desc`,
    ),
  ]);

  const members = new Map(
    [...ADMIN_EMAILS].map((email) => [email, { email, created_at: null }]),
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
      {status === 'already-admin' ? <p className="admin-notice bad">That email already has administrator access.</p> : null}
      {status === 'invalid-email' ? <p className="admin-notice bad">Enter a valid email address.</p> : null}
      {status === 'email-failed' ? <p className="admin-notice bad">We could not deliver that invitation. Please check the email settings and try again.</p> : null}
      {status === 'invite-failed' ? <p className="admin-notice bad">We could not create the invitation. Please try again.</p> : null}

      <section className="admin-card admin-team-invite">
        <div className="admin-card-head">
          <div>
            <h2>Invite an administrator</h2>
            <p>They’ll receive a secure link to set a password and activate their account.</p>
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

      <section className="admin-card">
        <div className="admin-card-head"><h2>Active administrators</h2></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Email</th><th>Access since</th></tr></thead>
            <tbody>
              {[...members.values()].map((member) => (
                <tr key={member.email}>
                  <td>{member.email}</td>
                  <td>{formatDate(member.created_at)}</td>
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
              <thead><tr><th>Email</th><th>Invited by</th><th>Expires</th></tr></thead>
              <tbody>
                {invitationsResult.rows.map((invitation) => (
                  <tr key={invitation.email}>
                    <td>{invitation.email}</td>
                    <td>{invitation.invited_by_email}</td>
                    <td>{formatDate(invitation.expires_at)}</td>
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
