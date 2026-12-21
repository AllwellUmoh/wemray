import { requireAdmin } from '@/lib/admin-auth';
import { getRaynovationCommunityUrl } from '@/lib/raynovation/community';
import CommunityLinkForm from './CommunityLinkForm';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Raynovation Community | Wemray Admin',
  robots: { index: false, follow: false },
};

export default async function RaynovationCommunityPage() {
  await requireAdmin();
  const inviteUrl = await getRaynovationCommunityUrl();

  return (
    <>
      <div className="admin-top">
        <div><h1>Raynovation community</h1><p>Manage the WhatsApp invite shared with eligible students.</p></div>
      </div>
      <section className="admin-panel admin-editor-panel">
        <div className="admin-editor-section-head">
          <div><span className="admin-editor-kicker">Raynovation</span><h2>Community invite</h2>
            <p>Changes apply to the student dashboard, quiz result page, and future scholarship emails.</p>
          </div>
        </div>
        <CommunityLinkForm inviteUrl={inviteUrl} />
      </section>
    </>
  );
}
