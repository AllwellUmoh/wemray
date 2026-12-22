'use client';

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, X } from 'lucide-react';
import { switchRaynovationTrackAction } from './actions';

const TRACK_DETAILS = {
  'web-design-development': 'Design and build responsive websites, then learn how to bring them to life on the web.',
  'graphics-product-design': 'Develop visual identities and create clear, useful experiences for digital products.',
  'ai-essential': 'Build practical AI fluency and use helpful tools with care in everyday work.',
  'digital-marketing': 'Plan digital campaigns, create content and understand how to measure results.',
};

export default function TrackSwitchForm({ currentTrack, currentTrackLabel, tracks, isOpen, hasSwitched, studentKey }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(switchRaynovationTrackAction, null);
  const [selected, setSelected] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const availableTracks = useMemo(() => tracks.filter((track) => track.key !== currentTrack), [tracks, currentTrack]);
  const canSwitch = isOpen && !hasSwitched && availableTracks.length > 0;
  const storageKey = `raynovation-track-switch-dismissed:${studentKey}`;
  const selectedTrack = useMemo(() => availableTracks.find((track) => track.key === selected), [availableTracks, selected]);

  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    setSelected('');
    setConfirming(false);
    try { window.sessionStorage.setItem(storageKey, '1'); } catch {}
  }, [storageKey]);

  useEffect(() => {
    if (!canSwitch) return;
    try {
      if (window.sessionStorage.getItem(storageKey) === '1') return;
    } catch {}
    setDialogOpen(true);
  }, [canSwitch, storageKey]);

  useEffect(() => {
    if (state?.success) {
      closeDialog();
      router.refresh();
    }
  }, [state?.success, closeDialog, router]);

  useEffect(() => {
    if (!dialogOpen) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [dialogOpen, closeDialog]);

  if (!canSwitch) return null;

  return (
    <div className="ryst-track-switch-entry">
      <button className="ryst-track-open-button" type="button" onClick={() => setDialogOpen(true)}>
        Switch programme <ArrowRight size={14} aria-hidden="true" />
      </button>
      {dialogOpen ? <div className="ryst-track-switch-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
        <section className="ryst-track-switch-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="ryst-track-switch-title" aria-describedby="ryst-track-switch-description" tabIndex={-1}>
          <div className="ryst-track-dialog-topline"><span className="ryst-eyebrow">PROGRAMME CHOICE</span><button ref={closeRef} className="ryst-track-dialog-close" type="button" onClick={closeDialog} aria-label="Close programme switch"><X size={19} /></button></div>
          <h2 id="ryst-track-switch-title">You can now switch your program</h2>
          <p className="ryst-track-dialog-description" id="ryst-track-switch-description">The programme switch window is open. Choose another track if it better fits your goals, or close this window to stay where you are.</p>
          <div className="ryst-track-current"><span>Current track</span><strong>{currentTrackLabel}</strong><span className="ryst-track-current-check"><Check size={14} aria-hidden="true" />Selected</span></div>

          <form className="ryst-track-switch-form" action={action}>
            <input type="hidden" name="track_key" value={selected} />
            <fieldset className="ryst-track-options">
              <legend>Choose a different track</legend>
              <p className="ryst-track-switch-help">You can switch once while the window is open.</p>
              <div className="ryst-track-option-grid">
                {availableTracks.map((track, index) => (
                  <label className={'ryst-track-option' + (selected === track.key ? ' is-selected' : '')} key={track.key}>
                    <input type="radio" name="track-choice" value={track.key} checked={selected === track.key} onChange={() => { setSelected(track.key); setConfirming(false); }} />
                    <span className="ryst-track-option-number">0{index + 1}</span>
                    <strong>{track.label}</strong>
                    <span className="ryst-track-option-description">{TRACK_DETAILS[track.key] || 'Build practical skills and complete guided projects in this programme.'}</span>
                    <span className="ryst-track-option-check" aria-hidden="true"><Check size={13} /></span>
                  </label>
                ))}
              </div>
            </fieldset>
            {state?.error ? <p className="ryst-alert" role="alert">{state.error}</p> : null}
            {confirming && selectedTrack ? <div className="ryst-track-confirm" role="group" aria-label="Confirm programme switch">
              <div><strong>Switch to {selectedTrack.label}?</strong><p>This is your one programme change. Your calendar and learning tasks will move to this track.</p></div>
              <div className="ryst-track-confirm-actions"><button className="ryst-track-secondary-button" type="button" onClick={() => setConfirming(false)} disabled={pending}>Choose another</button><button className="ryst-track-confirm-button" type="submit" disabled={pending}>{pending ? 'Updating…' : 'Confirm switch'} <ArrowRight size={15} aria-hidden="true" /></button></div>
            </div> : <div className="ryst-track-dialog-actions"><button className="ryst-track-dialog-dismiss" type="button" onClick={closeDialog}>Stay on my current track</button><button className="ryst-track-review-button" type="button" disabled={!selected} onClick={() => setConfirming(true)}>Review switch <ArrowRight size={15} aria-hidden="true" /></button></div>}
          </form>
        </section>
      </div> : null}
    </div>
  );
}
