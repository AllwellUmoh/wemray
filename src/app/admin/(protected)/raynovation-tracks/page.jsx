import { requireAdmin } from '@/lib/admin-auth';
import { listRaynovationTracks } from '@/lib/raynovation/tracks';
import TrackForm from './TrackForm';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Raynovation Tracks | Wemray Admin',
  robots: { index: false, follow: false },
};

export default async function RaynovationTracksPage({ searchParams }) {
  await requireAdmin();
  const [tracks, params] = await Promise.all([
    listRaynovationTracks({ includeInactive: true }),
    searchParams,
  ]);
  const nextOrder = Math.max(0, ...tracks.map((track) => Number(track.sort_order))) + 1;

  return (
    <>
      <div className="admin-top">
        <div><h1>Raynovation tracks</h1><p>Manage the training choices shown on Raynovation applications.</p></div>
      </div>
      {params?.saved ? <p className="admin-notice ok" role="status">Track saved.</p> : null}
      <section className="admin-panel admin-editor-panel">
        <div className="admin-editor-section-head"><div><span className="admin-editor-kicker">Raynovation</span><h2>Add a track</h2></div></div>
        <TrackForm key={params?.saved || 'new'} nextOrder={nextOrder} />
      </section>
      <section className="admin-panel">
        <div className="admin-editor-section-head"><div><h2>Current tracks</h2><p>Expand a track to edit its details or availability.</p></div></div>
        {tracks.length ? tracks.map((track) => (
          <details key={track.key} className="ra-track-editor">
            <summary><strong>{track.label}</strong> <span>{track.is_active ? 'Active' : 'Inactive'}</span></summary>
            <TrackForm track={track} />
          </details>
        )) : <p>No Raynovation tracks yet.</p>}
      </section>
    </>
  );
}
