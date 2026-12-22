'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ShieldAlert, Sparkles } from 'lucide-react';
import { switchRaynovationTrackAction } from './actions';

const TRACK_DETAILS = {
  'web-design-development': 'Design and build responsive websites, then learn how to bring them to life on the web.',
  'graphics-product-design': 'Develop visual identities and create clear, useful experiences for digital products.',
  'ai-essential': 'Build practical AI fluency and use helpful tools with care in everyday work.',
  'digital-marketing': 'Plan digital campaigns, create content and understand how to measure results.',
};

export default function TrackSwitchForm({ currentTrack, currentTrackLabel, tracks, isOpen, hasSwitched }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(switchRaynovationTrackAction, null);
  const [selected, setSelected] = useState('');
  const [confirming, setConfirming] = useState(false);
  const selectedTrack = useMemo(() => tracks.find((track) => track.key === selected), [tracks, selected]);
  useEffect(() => {
    if (state?.success) router.refresh();
  }, [state?.success, router]);
  const availableTracks = tracks.filter((track) => track.key !== currentTrack);

  return (
    <section className="ryst-track-switch-panel" aria-labelledby="ryst-track-switch-title">
      <div className="ryst-track-switch-heading">
        <span className="ryst-track-switch-mark" aria-hidden="true"><Sparkles size={19} /></span>
        <div><span className="ryst-eyebrow">PROGRAMME CHOICE</span><h2 id="ryst-track-switch-title">Your learning track</h2>
          <p>Your selected track shapes the classes, tasks and calendar in your dashboard.</p></div>
      </div>
      <div className="ryst-track-current"><span>Current track</span><strong>{currentTrackLabel}</strong><span className="ryst-track-current-check"><Check size={14} aria-hidden="true" />Selected</span></div>

      {hasSwitched ? <div className="ryst-track-switch-closed"><ShieldAlert size={19} aria-hidden="true" /><p><strong>Your track is set.</strong><span>You’ve used your one track change, so this programme choice is now final.</span></p></div>
        : !isOpen ? <div className="ryst-track-switch-closed"><ShieldAlert size={19} aria-hidden="true" /><p><strong>Track changes are closed.</strong><span>Your selected track remains active. The change option will appear here when the admin opens another window.</span></p></div>
          : availableTracks.length === 0 ? <div className="ryst-track-switch-closed"><ShieldAlert size={19} aria-hidden="true" /><p><strong>No other tracks are available right now.</strong><span>Contact Raynovation support if you think another programme should be listed.</span></p></div>
            : <form className="ryst-track-switch-form" action={action}>
              <input type="hidden" name="track_key" value={selected} />
              <fieldset className="ryst-track-options">
                <legend>Choose another track</legend>
                <p className="ryst-track-switch-help">You can make this change once while the switch window is open.</p>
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
              {confirming && selectedTrack ? <div className="ryst-track-confirm" role="group" aria-label="Confirm track switch">
                <div><strong>Switch to {selectedTrack.label}?</strong><p>This is your one track change. Your learning calendar and tasks will move to the new track.</p></div>
                <div className="ryst-track-confirm-actions"><button className="ryst-track-secondary-button" type="button" onClick={() => setConfirming(false)} disabled={pending}>Choose another</button><button className="ryst-track-confirm-button" type="submit" disabled={pending}>{pending ? 'Updating…' : 'Confirm switch'} <ArrowRight size={15} aria-hidden="true" /></button></div>
              </div> : <button className="ryst-track-review-button" type="button" disabled={!selected} onClick={() => setConfirming(true)}>Review track change <ArrowRight size={15} aria-hidden="true" /></button>}
            </form>}
    </section>
  );
}
