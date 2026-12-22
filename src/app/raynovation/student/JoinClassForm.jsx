'use client';

import { useState } from 'react';

export default function JoinClassForm({ sessionId, onJoined }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fallback, setFallback] = useState('');

  async function join() {
    if (pending) return;
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    setPending(true);
    setError('');
    setFallback('');
    try {
      const data = new FormData();
      data.set('session_id', sessionId);
      const response = await fetch('/api/raynovation/learning/attendance', { method: 'POST', body: data });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error || 'This class could not be opened.');
      if (tab && !tab.closed) {
        tab.location.replace(result.url);
        onJoined?.(true);
      } else {
        setFallback(result.url);
        onJoined?.(false);
      }
    } catch (reason) {
      tab?.close();
      setError(reason.message || 'Attendance could not be recorded. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return <div>
    {!fallback ? <button className="rl-join-button" type="button" onClick={join} disabled={pending}>
      {pending ? 'Recording attendance…' : 'Join class and mark attendance ↗'}
    </button> : null}
    {error ? <p className="rl-task-error" role="alert">{error}</p> : null}
    {fallback ? <p><a className="rl-join-button" href={fallback} target="_blank" rel="noopener noreferrer" onClick={() => onJoined?.(true)}>Open class ↗</a></p> : null}
  </div>;
}
