'use client';

import { useEffect, useState } from 'react';

export default function CommunityInvitePrompt({ studentId, loginAt, joinedAt, quizSlug, communityUrl }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const loginKey = loginAt ? new Date(loginAt).toISOString() : 'current-session';
  const promptKey = `raynovation-community-prompt:${studentId}:${loginKey}`;

  useEffect(() => {
    if (joinedAt) return;
    const showPrompt = () => {
      try {
        if (quizSlug && !window.sessionStorage.getItem(`raynovation-quiz-alert-dismissed:${quizSlug}`)) return;
        if (window.sessionStorage.getItem(promptKey)) return;
        window.sessionStorage.setItem(promptKey, 'shown');
      } catch {
        // Show the prompt if browser storage is unavailable.
      }
      setOpen(true);
    };
    showPrompt();
    window.addEventListener('raynovation-quiz-alert-dismissed', showPrompt);
    return () => window.removeEventListener('raynovation-quiz-alert-dismissed', showPrompt);
  }, [joinedAt, promptKey, quizSlug]);

  async function confirmJoined() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/raynovation/community-membership', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'We could not save your confirmation. Please try again.');
      try {
        window.sessionStorage.setItem(promptKey, 'joined');
      } catch {
        // The server confirmation is saved even if browser storage is unavailable.
      }
      setOpen(false);
    } catch (requestError) {
      setError(requestError.message || 'We could not save your confirmation. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div className="ryst-community-prompt-backdrop">
      <section className="ryst-community-prompt" role="dialog" aria-modal="true" aria-labelledby="ryst-community-title">
        <span className="ryst-community-prompt-mark" aria-hidden="true">R</span>
        <span className="ryst-eyebrow">RAYNOVATION COMMUNITY</span>
        <h2 id="ryst-community-title">Stay close to your cohort</h2>
        <p>Join the official WhatsApp community for training updates, useful reminders, and support from your cohort.</p>
        <a className="ryst-primary-button ryst-community-prompt-join" href={communityUrl} target="_blank" rel="noopener noreferrer">
          Join the WhatsApp community
        </a>
        {error ? <p className="ryst-community-prompt-error" role="alert">{error}</p> : null}
        <button className="ryst-community-prompt-confirm" type="button" onClick={confirmJoined} disabled={saving}>
          {saving ? 'Saving…' : 'Yes, I have joined'}
        </button>
        <button className="ryst-quiz-alert-later" type="button" onClick={() => setOpen(false)} disabled={saving}>
          I’ll join later
        </button>
      </section>
    </div>
  );
}
