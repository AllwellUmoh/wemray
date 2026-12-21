'use client';

import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';

const NUDGE_KEY = 'wemray.assistant.nudge';
const EMPTY = { courses: [], tracks: [] };

export default function AssistantLauncher() {
  const [Chat, setChat] = useState(null);
  const [catalogue, setCatalogue] = useState(EMPTY);
  const [catalogueStatus, setCatalogueStatus] = useState('idle');
  const [nudge, setNudge] = useState(false);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(NUDGE_KEY)) return undefined;
    } catch {
      return undefined;
    }
    const timer = setTimeout(() => {
      setNudge(true);
      try { sessionStorage.setItem(NUDGE_KEY, '1'); } catch {}
    }, 9000);
    return () => clearTimeout(timer);
  }, []);

  async function loadCatalogue() {
    setCatalogueStatus('loading');
    try {
      const response = await fetch('/api/academy/assistant-catalogue');
      if (!response.ok) throw new Error('Catalogue unavailable');
      const data = await response.json();
      setCatalogue({ courses: data.courses || [], tracks: data.tracks || [] });
      setCatalogueStatus('ready');
    } catch {
      setCatalogueStatus('error');
    }
  }

  async function openChat() {
    if (opening) return;
    setOpening(true);
    setOpenError(false);
    setNudge(false);
    if (catalogueStatus === 'idle' || catalogueStatus === 'error') loadCatalogue();
    try {
      const module = await import('./Assistant');
      setChat(() => module.default);
    } catch {
      setOpenError(true);
    } finally {
      setOpening(false);
    }
  }

  if (Chat) return <Chat {...catalogue} catalogueStatus={catalogueStatus} onRetryCatalogue={loadCatalogue} initiallyOpen />;

  return (
    <div className="ast" id="ast">
      {(nudge || openError) && (
        <button className="ast-nudge" type="button" onClick={openChat} disabled={opening}>
          <span>{openError ? 'Chat could not open. Try again.' : 'Need a hand? I can point you the right way.'}</span>
          <i aria-hidden="true">×</i>
        </button>
      )}
      <button className="ast-fab" id="astFab" type="button" aria-label={opening ? 'Opening chat' : 'Chat with Ray, the Wemray assistant'} aria-expanded="false" onClick={openChat} disabled={opening}>
        <MessageCircle className="ast-chat" size={30} strokeWidth={2} aria-hidden="true" />
        <i className="ast-dot" />
      </button>
    </div>
  );
}
