'use client';

import { useActionState, useState } from 'react';
import { saveRaynovationTrackAction } from './actions';

export default function TrackForm({ track = null, nextOrder = 0 }) {
  const [state, formAction, pending] = useActionState(saveRaynovationTrackAction, null);
  const [label, setLabel] = useState(track?.label || '');
  const [description, setDescription] = useState(track?.description || '');
  const [order, setOrder] = useState(track?.sort_order ?? nextOrder);
  const [active, setActive] = useState(track?.is_active ?? true);

  return (
    <form className="admin-form admin-editor-form raynovation-track-form" action={formAction}>
      {track ? <input type="hidden" name="key" value={track.key} /> : null}
      <div className="admin-editor-grid">
        <label className="admin-field admin-field-wide">Track name
          <input name="label" value={label} onChange={(event) => setLabel(event.target.value)} maxLength={160} required />
        </label>
        <label className="admin-field">Display order
          <input name="sort_order" type="number" min="0" max="1000000" value={order} onChange={(event) => setOrder(event.target.value)} required />
        </label>
        <label className="admin-field admin-field-wide">Description
          <textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={3} />
        </label>
        <label className="admin-field">
          <span><input name="is_active" type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Available on the application form</span>
        </label>
      </div>
      {state?.error ? <p className="admin-notice bad" role="alert">{state.error}</p> : null}
      <button className="admin-button admin-button-primary" type="submit" disabled={pending}>
        {pending ? 'Saving…' : track ? 'Save changes' : 'Add track'}
      </button>
    </form>
  );
}
