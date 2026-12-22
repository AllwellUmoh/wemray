'use client';

import { useEffect, useRef, useState } from 'react';
import { Video } from 'lucide-react';
import JoinClassForm from './JoinClassForm';

export default function LiveClassModal() {
  const [live, setLive] = useState(null);
  const dialog = useRef(null);
  const skipped = useRef(new Set());
  const keepOpen = useRef(false);

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (keepOpen.current) return;
      try {
        const response = await fetch('/api/raynovation/learning/live-class', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setLive(data.classes.find((item) => !skipped.current.has(item.id)) || null);
      } catch {}
    }
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (live && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!live && dialog.current?.open) dialog.current.close();
  }, [live]);

  function dismiss() {
    if (live) skipped.current.add(live.id);
    keepOpen.current = false;
    setLive(null);
  }

  return <dialog className="rl-session-dialog" ref={dialog} aria-labelledby="rl-live-title" onClose={dismiss}>
    {live ? <div className="rl-dialog-content">
      <button className="rl-dialog-close" type="button" onClick={() => dialog.current?.close()} aria-label="Dismiss live class">×</button>
      <span className="rl-calendar-badge"><Video size={15} aria-hidden="true" /> Class is live</span>
      <h2 id="rl-live-title">{live.title}</h2>
      <p className="rl-dialog-description">Your class has started. Joining records your attendance for this session.</p>
      <p className="rl-calendar-muted">Ends {new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: live.time_zone }).format(new Date(live.ends_at))} · {live.time_zone}</p>
      <JoinClassForm sessionId={live.id} onJoined={(opened) => {
        skipped.current.add(live.id);
        keepOpen.current = !opened;
        if (opened) setLive(null);
      }} />
    </div> : null}
  </dialog>;
}
