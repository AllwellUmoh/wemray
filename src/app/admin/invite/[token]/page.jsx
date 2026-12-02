import Link from 'next/link';
import Image from 'next/image';
import { getActiveAdminInvitation } from '@/lib/admin-invitations';
import InviteAcceptanceForm from './InviteAcceptanceForm';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Accept Admin Invitation | Wemray',
  robots: { index: false, follow: false },
};

export default async function AdminInvitationPage({ params }) {
  const { token } = await params;
  const invitation = await getActiveAdminInvitation(token);

  return (
    <div className="admin-body admin-login-page">
      <section className="admin-login-card">
        <div className="admin-login-brand">
          <Image src="/logo.png" alt="" width={36} height={36} />
          WEMRAY
        </div>
        {invitation ? (
          <>
            <p className="admin-invite-eyebrow">Administrator invitation</p>
            <h1>Set up your account.</h1>
            <p>You’ve been invited to help manage the Wemray admin workspace. Choose a secure password to get started.</p>
            <InviteAcceptanceForm token={token} email={invitation.email} />
            <p className="admin-login-note">This invitation expires {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(invitation.expires_at))}.</p>
          </>
        ) : (
          <>
            <h1>Invitation unavailable.</h1>
            <p>This link may have expired or already been used. Ask the Wemray super admin to send you a new invitation.</p>
            <p className="admin-login-note"><Link href="/admin/login">Go to admin sign in</Link></p>
          </>
        )}
      </section>
    </div>
  );
}
