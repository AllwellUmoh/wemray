'use client';

import { useActionState, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { saveRaynovationCommunityAction } from './actions';

export default function CommunityLinkForm({ inviteUrl }) {
  const [state, formAction, pending] = useActionState(saveRaynovationCommunityAction, null);
  const [value, setValue] = useState(inviteUrl);

  return (
    <form className="admin-form admin-editor-form" action={formAction}>
      <label className="admin-field">WhatsApp group invite link
        <input
          name="invite_url" type="url" value={value} onChange={(event) => setValue(event.target.value)}
          placeholder="https://chat.whatsapp.com/..." maxLength={2048} required
        />
        <small>Paste the invite link from your Raynovation WhatsApp group.</small>
      </label>
      {state?.error ? <p className="admin-notice bad" role="alert">{state.error}</p> : null}
      {state?.success && value.trim() === state.url ? <p className="admin-notice ok" role="status">Community link saved.</p> : null}
      <button className="admin-button admin-button-primary" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save community link'}
      </button>
      <a className="btn btn-secondary" href={inviteUrl} target="_blank" rel="noopener noreferrer">
        Open current invite <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </form>
  );
}
