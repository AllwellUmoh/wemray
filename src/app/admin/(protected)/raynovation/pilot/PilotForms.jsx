'use client';

import { useActionState } from 'react';
import { PILOT_CHECKS } from '@/lib/raynovation/learning-pilot';
import { cancelPilotAction, reviewPilotAction, startPilotAction } from './actions';

export function StartPilotForm({ cohortId, week, ready }) {
  const [state, action, pending] = useActionState(startPilotAction, null);
  return <form className="rl-form" action={action}>
    <input type="hidden" name="cohort_id" value={cohortId} /><input type="hidden" name="week" value={week} />
    <label className="rl-check"><input type="checkbox" name="confirm" required />
      Publish only this week to the students already assigned to this cohort</label>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    <div><button className="rl-button" disabled={!ready || pending}>{pending ? 'Starting…' : 'Start sample-week pilot'}</button></div>
  </form>;
}

export function PilotReviewForm({ cohortId, pilot, missingLinks, drafts }) {
  const [state, action, pending] = useActionState(reviewPilotAction, null);
  return <form className="rl-form" action={action}>
    <input type="hidden" name="cohort_id" value={cohortId} />
    <fieldset className="rl-form-section"><legend>Pilot review checklist</legend>
      {PILOT_CHECKS.map(([key, label]) => <label key={key} className="rl-check">
        <input type="checkbox" name={'check_' + key} defaultChecked={pilot.checklist?.[key] === true} />{label}
      </label>)}
    </fieldset>
    <label className="rl-field"><span>Review notes</span><textarea name="notes" maxLength={10000} rows={4}
      defaultValue={pilot.notes || ''} placeholder="Record issues, fixes and the pilot outcome." /></label>
    {missingLinks ? <p className="rl-notice">{missingLinks} scheduled classes across the full cohort still need meeting links.</p> : null}
    {drafts ? <p className="rl-notice">{drafts} draft activities will remain hidden after the full release.</p> : null}
    <label className="rl-check"><input type="checkbox" name="confirm_release" />
      I have reviewed the checklist and want to open the full cohort schedule</label>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    <div className="rl-form-actions">
      <button className="rl-outline-button" name="intent" value="save" disabled={pending}>Save review</button>
      <button className="rl-button" name="intent" value="release" disabled={pending || Boolean(missingLinks)}>Release full schedule</button>
    </div>
  </form>;
}

export function CancelPilotForm({ cohortId }) {
  const [state, action, pending] = useActionState(cancelPilotAction, null);
  return <form className="rl-form" action={action} onSubmit={(event) => {
    if (!window.confirm('Return the cohort to draft? Students will temporarily lose access to this pilot. Their work will be kept.')) event.preventDefault();
  }}>
    <input type="hidden" name="cohort_id" value={cohortId} />
    <label className="rl-check"><input type="checkbox" name="confirm" required /> Return this pilot to draft and retain student work</label>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    <div><button className="rl-outline-button" disabled={pending}>Return to draft</button></div>
  </form>;
}
