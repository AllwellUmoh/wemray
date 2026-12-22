'use client';

import { useActionState } from 'react';
import { setTrackSwitchingAction } from './actions';

export default function TrackSwitchingControl({ initialOpen }) {
  const [state, action, pending] = useActionState(setTrackSwitchingAction, null);
  const isOpen = state?.isOpen ?? initialOpen;
  return <div className="rl-track-switch-control">
    <p className="rl-track-switch-state">Track changes are <strong>{isOpen ? 'open' : 'closed'}</strong>.</p>
    <form action={action}>
      <input type="hidden" name="is_open" value={isOpen ? 'false' : 'true'} />
      <button className="rl-button" type="submit" disabled={pending}>
        {pending ? 'Saving…' : isOpen ? 'Close track changes' : 'Open track changes'}
      </button>
    </form>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    {state?.saved ? <p className="rl-success" role="status">Track change window updated.</p> : null}
  </div>;
}
