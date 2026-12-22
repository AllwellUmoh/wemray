'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { switchRaynovationTrackAction } from './actions';

export default function TrackSwitchForm({ currentTrack, tracks }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(switchRaynovationTrackAction, null);
  useEffect(() => {
    if (state?.success) router.refresh();
  }, [state?.success, router]);
  return <div className="ryst-track-switch">
    <p>You can change your track once while this window is open. Your calendar will follow your new track.</p>
    <form action={action}>
      <label htmlFor="ryst-next-track">Choose a new track</label>
      <select id="ryst-next-track" name="track_key" defaultValue="" required>
        <option value="" disabled>Select a track</option>
        {tracks.filter((track) => track.key !== currentTrack).map((track) =>
          <option key={track.key} value={track.key}>{track.label}</option>)}
      </select>
      {state?.error ? <p className="ryst-alert" role="alert">{state.error}</p> : null}
      {state?.success ? <p className="ryst-alert ryst-alert-success" role="status">Your track has changed to {state.trackLabel}.</p> : null}
      <button type="submit" disabled={pending}>{pending ? 'Changing track…' : 'Switch track'}</button>
    </form>
  </div>;
}
