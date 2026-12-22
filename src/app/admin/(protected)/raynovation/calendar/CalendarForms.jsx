'use client';

import { useActionState, useState } from 'react';
import {
  calendarWeekStart, formatCalendarDate, isCalendarTime, isDateOnly, makeCalendarSessions,
} from '@/lib/raynovation/learning-calendar';
import { hasTrackCurriculum, trackClasses } from '@/lib/raynovation/track-curriculum';
import {
  assignStudentAction, createCohortAction, removeStudentAction, saveSessionAction,
  updateCohortAction, updateSeriesAction,
} from './actions';

function useFields(initial) {
  const [fields, setFields] = useState(initial);
  function change(event) {
    const { name, value, type, checked } = event.target;
    setFields((previous) => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
  }
  return [fields, change];
}

function ActionForm({ action, children, label, confirmText }) {
  const [state, submit, pending] = useActionState(action, null);
  return (
    <form className="rl-form" action={submit} onSubmit={(event) => {
      if (confirmText && !window.confirm(confirmText)) event.preventDefault();
    }}>
      {children}
      {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
      <div className="rl-form-actions">
        <button className="rl-button" type="submit" disabled={pending}>{pending ? 'Saving…' : label}</button>
      </div>
    </form>
  );
}

function Field({ label, name, fields, change, hint, wide = false, ...inputProps }) {
  return (
    <label className={'rl-field' + (wide ? ' rl-field-wide' : '')}>
      <span>{label}</span>
      <input name={name} value={fields[name] ?? ''} onChange={change} {...inputProps} />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

function SelectField({ label, name, fields, change, children }) {
  return (
    <label className="rl-field">
      <span>{label}</span>
      <select name={name} value={fields[name]} onChange={change} required>{children}</select>
    </label>
  );
}

export function CohortCreateForm({ tracks }) {
  const [fields, change] = useFields({
    name: '', track_key: tracks[0]?.key || '', start_date: '', duration_weeks: '6',
    time_zone: 'Africa/Lagos', monday_time: '10:00', thursday_time: '10:00',
    duration_minutes: '120', join_url: '', use_outline: true,
  });
  const outlineAvailable = hasTrackCurriculum(fields.track_key) && Number(fields.duration_weeks) === 6;
  const weeks = Number(fields.duration_weeks);
  const previewReady = isDateOnly(fields.start_date) && calendarWeekStart(fields.start_date) === fields.start_date &&
    Number.isInteger(weeks) && weeks >= 1 && weeks <= 52 &&
    isCalendarTime(fields.monday_time) && isCalendarTime(fields.thursday_time);
  const preview = previewReady ? makeCalendarSessions({
    startDate: fields.start_date, weeks, mondayTime: fields.monday_time, thursdayTime: fields.thursday_time,
    durationMinutes: Number(fields.duration_minutes), useDigitalOutline: outlineAvailable && fields.use_outline && fields.track_key === 'digital-marketing',
  }) : [];
  if (previewReady && outlineAvailable && fields.use_outline && fields.track_key !== 'digital-marketing') {
    const titles = trackClasses(fields.track_key, fields.start_date, weeks);
    preview.forEach((session, index) => { session.title = titles[index].title; });
  }
  return (
    <ActionForm action={createCohortAction} label="Create draft cohort">
      <div className="rl-field-grid">
        <Field label="Cohort name" name="name" fields={fields} change={change} maxLength={120} required placeholder="Digital Marketing, Cohort 1" />
        <SelectField label="Raynovation track" name="track_key" fields={fields} change={change}>
          {tracks.map((track) => <option key={track.key} value={track.key}>{track.label}</option>)}
        </SelectField>
        <Field label="First Monday" name="start_date" fields={fields} change={change} type="date" required min="2000-01-01" max="2100-12-31" hint="Classes are generated on Mondays and Thursdays." />
        <Field label="Duration in weeks" name="duration_weeks" fields={fields} change={change} type="number" min="1" max="52" required />
        <Field label="Monday start time" name="monday_time" fields={fields} change={change} type="time" required />
        <Field label="Thursday start time" name="thursday_time" fields={fields} change={change} type="time" required />
        <Field label="Class length in minutes" name="duration_minutes" fields={fields} change={change} type="number" min="15" max="720" required />
        <Field label="Cohort timezone" name="time_zone" fields={fields} change={change} list="rl-timezones" required maxLength={100} hint="Use an IANA timezone, such as Africa/Lagos." />
        <Field label="Shared meeting link (optional)" name="join_url" fields={fields} change={change} type="url" maxLength={2048} wide hint="Applied to every generated class. You can change individual links later." />
      </div>
      <datalist id="rl-timezones">
        {['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Europe/London', 'UTC'].map((zone) => <option key={zone} value={zone} />)}
      </datalist>
      {outlineAvailable ? <label className="rl-check"><input type="checkbox" name="use_outline" checked={fields.use_outline} onChange={change} /> Use the six-week track outline and create draft weekday activities</label> : null}
      {preview.length ? <details className="rl-preview">
        <summary>Preview {preview.length} classes</summary>
        <ul>{preview.map((session) => <li key={session.date}><strong>{formatCalendarDate(session.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</strong> · {session.startTime} · {session.title}</li>)}</ul>
      </details> : <p className="rl-muted">Choose a Monday to preview the generated classes.</p>}
    </ActionForm>
  );
}

export function CohortSettingsForm({ cohort }) {
  const [fields, change] = useFields({ name: cohort.name, start_date: cohort.start_date, status: cohort.status });
  return (
    <ActionForm action={updateCohortAction} label="Save cohort settings">
      <input type="hidden" name="cohort_id" value={cohort.id} />
      <div className="rl-field-grid">
        <Field label="Cohort name" name="name" fields={fields} change={change} required maxLength={120} />
        <Field label="First Monday" name="start_date" fields={fields} change={change} type="date" required min="2000-01-01" max="2100-12-31" hint="Changing this date shifts generated class dates. Individually edited classes keep their dates." />
        <SelectField label="Publication status" name="status" fields={fields} change={change}>
          <option value="draft">Draft</option><option value="published">Published</option>
        </SelectField>
      </div>
      <p className="rl-muted">Published calendars are visible to scholarship-approved students who selected this track.</p>
    </ActionForm>
  );
}

export function SeriesForm({ cohort, affected }) {
  const [fields, change] = useFields({
    monday_time: cohort.monday_time, thursday_time: cohort.thursday_time,
    duration_minutes: String(cohort.duration_minutes), shared_join_url: '',
  });
  return (
    <ActionForm action={updateSeriesAction} label="Update future class times">
      <input type="hidden" name="cohort_id" value={cohort.id} />
      <div className="rl-field-grid">
        <Field label="Monday start time" name="monday_time" fields={fields} change={change} type="time" required />
        <Field label="Thursday start time" name="thursday_time" fields={fields} change={change} type="time" required />
        <Field label="Class length in minutes" name="duration_minutes" fields={fields} change={change} type="number" min="15" max="720" required />
        <Field label="Replacement meeting link (optional)" name="shared_join_url" fields={fields} change={change} type="url" maxLength={2048} wide hint="Leave blank to keep existing links. Applies only to the classes listed below." />
      </div>
      <details className="rl-preview">
        <summary>Preview {affected.length} affected future classes</summary>
        {affected.length ? <ul>{affected.map((s) => <li key={s.id}>{s.session_date} · {s.start_time} · {s.title}</li>)}</ul> : <p>No future, unedited generated classes remain.</p>}
      </details>
      <label className="rl-check"><input type="checkbox" name="confirm_series" required /> Apply to future generated classes that have not been edited individually</label>
    </ActionForm>
  );
}

export function SessionForm({ cohort, session, initialDate }) {
  const [fields, change] = useFields({
    title: session?.title || '', description: session?.description || '', facilitator: session?.facilitator || '',
    session_date: session?.session_date || initialDate, start_time: session?.start_time || cohort.monday_time,
    duration_minutes: String(session?.duration_minutes || cohort.duration_minutes),
    join_url: session?.join_url || '', status: session?.status || 'scheduled',
  });
  return (
    <ActionForm action={saveSessionAction} label={session ? 'Save class changes' : 'Add class'}>
      <input type="hidden" name="cohort_id" value={cohort.id} />
      {session ? <input type="hidden" name="session_id" value={session.id} /> : null}
      <div className="rl-field-grid">
        <Field label="Class title" name="title" fields={fields} change={change} required maxLength={160} wide />
        <Field label="Class date" name="session_date" fields={fields} change={change} type="date" required min="2000-01-01" max="2100-12-31" />
        <Field label="Start time" name="start_time" fields={fields} change={change} type="time" required />
        <Field label="Length in minutes" name="duration_minutes" fields={fields} change={change} type="number" min="15" max="720" required />
        <Field label="Facilitator" name="facilitator" fields={fields} change={change} maxLength={120} />
        <Field label="Join class link" name="join_url" fields={fields} change={change} type="url" maxLength={2048} wide hint="Add the meeting URL when it is ready." />
        <label className="rl-field rl-field-wide"><span>Class notes</span>
          <textarea name="description" value={fields.description} onChange={change} maxLength={4000} rows={4} />
        </label>
        <SelectField label="Class status" name="status" fields={fields} change={change}>
          <option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option>
        </SelectField>
      </div>
      <p className="rl-muted">All dates and times use {cohort.time_zone}.</p>
    </ActionForm>
  );
}

export function AssignStudentForm({ cohortId }) {
  const [fields, change] = useFields({ email: '' });
  return (
    <ActionForm action={assignStudentAction} label="Assign student">
      <input type="hidden" name="cohort_id" value={cohortId} />
      <Field label="Student’s registered email" name="email" fields={fields} change={change} type="email" required maxLength={254} hint="The student must have an approved scholarship for this track." />
    </ActionForm>
  );
}

export function RemoveStudentForm({ cohortId, membershipId }) {
  return (
    <ActionForm action={removeStudentAction} label="Remove from cohort" confirmText="Remove this student from the cohort? Their membership history will be kept.">
      <input type="hidden" name="cohort_id" value={cohortId} />
      <input type="hidden" name="membership_id" value={membershipId} />
    </ActionForm>
  );
}
