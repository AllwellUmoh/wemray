import Image from 'next/image';
import Link from 'next/link';
import { getActiveAdminInvitation } from '@/lib/admin-invitations';
import InviteAcceptanceForm from '@/app/admin/invite/[token]/InviteAcceptanceForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Accept Trainer Invitation | Raynovation', robots: { index: false, follow: false } };

export default async function TrainerInvitationPage({ params }) {
  const { token } = await params;
  const invitation = await getActiveAdminInvitation(token, 'trainer');
  return <main className="trainer-auth-page">
    <section className="trainer-auth-card">
      <Link href="/" className="trainer-brand"><Image src="/logo.png" alt="" width={36} height={36} />WEMRAY <small>RAYNOVATION</small></Link>
      {invitation ? <>
        <p className="trainer-kicker">TRAINER INVITATION · {invitation.track_label}</p>
        <h1>Set up your access.</h1>
        <p>You’ll be able to support students, classes and learning activities for the <strong>{invitation.track_label}</strong> track.</p>
        <InviteAcceptanceForm token={token} email={invitation.email} />
        <p className="trainer-auth-note">This invitation expires {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(invitation.expires_at))}.</p>
      </> : <>
        <h1>Invitation unavailable.</h1>
        <p>This link may have expired or already been used. Ask a Raynovation administrator to send another invitation.</p>
        <Link className="trainer-auth-back" href="/trainer/login">Go to trainer sign in</Link>
      </>}
    </section>
  </main>;
}
