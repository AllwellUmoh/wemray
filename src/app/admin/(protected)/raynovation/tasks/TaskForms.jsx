'use client';

import { useActionState, useState } from 'react';
import { CAPSTONE_RUBRIC } from '@/lib/raynovation/learning-tasks';
import { generateTrackActivitiesAction, reviewLearningCompletionAction, reviewLearningSubmissionAction, saveLearningTaskAction } from './actions';
import { hasTrackCurriculum } from '@/lib/raynovation/track-curriculum';

function Field({ label, children, wide = false, hint }) {
  return <label className={'rl-field' + (wide ? ' rl-field-wide' : '')}><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}

export function GenerateTrackActivitiesForm({ cohorts, selected = '' }) {
  const [state, action, pending] = useActionState(generateTrackActivitiesAction, null);
  const eligible = cohorts.filter((c) => c.duration_weeks === 6 && hasTrackCurriculum(c.track_key));
  return <form className="rl-form" action={action}>
    <Field label="Six-week track calendar">
      <select name="cohort_id" defaultValue={eligible.some((c) => c.id === selected) ? selected : ''} required>
        <option value="">Choose a calendar</option>
        {eligible.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
      </select>
    </Field>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    <button className="rl-button" disabled={pending || !eligible.length}>{pending ? 'Creating…' : 'Generate weekday activities'}</button>
  </form>;
}

export function TaskForm({ cohorts, task = null, initialCohort = '', initialDate = '' }) {
  const [state, action, pending] = useActionState(saveLearningTaskAction, null);
  const firstCohort = task?.cohort_id || initialCohort || cohorts[0]?.id || '';
  const firstDate = task?.release_date || initialDate || cohorts.find((c) => c.id === firstCohort)?.start_date || '';
  const [fields, setFields] = useState({
    cohort_id: firstCohort, kind: task?.kind || 'practice', title: task?.title || '',
    instructions: task?.instructions || '', submission_mode: task?.submission_mode || 'complete',
    graded: task?.graded || false, status: task?.status || 'draft',
    release_date: firstDate, release_time: task?.release_time || '09:00',
    due_date: task?.due_date || '', due_time: task?.due_time || '',
    suggested_minutes: task?.suggested_minutes == null ? '' : String(task.suggested_minutes),
    text_alternative: task?.text_alternative || '',
    rubric: (task?.rubric || []).map((item) => item.label + ' = ' + item.weight).join('\n'),
  });
  const [resources, setResources] = useState(task?.resources?.length ? task.resources : []);
  const [questions, setQuestions] = useState(task?.quiz_questions?.length ? task.quiz_questions : [
    { question: '', options: ['', '', ''], correct: 0 },
  ]);
  function change(event) {
    const { name, value, type, checked } = event.target;
    setFields((old) => ({ ...old, [name]: type === 'checkbox' ? checked : value,
      ...(name === 'kind' && value === 'quiz' ? { submission_mode: 'complete', graded: false } : {}) }));
  }
  function resourceChange(index, key, value) {
    setResources((old) => old.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }
  function input(name, props = {}) {
    return <input name={name} value={fields[name]} onChange={change} {...props} />;
  }
  function select(name, children, props = {}) {
    return <select name={name} value={fields[name]} onChange={change} {...props}>{children}</select>;
  }
  const cohort = cohorts.find((item) => item.id === fields.cohort_id);
  return (
    <form className="rl-form" action={action}>
      {task ? <input type="hidden" name="task_id" value={task.id} /> : null}
      {task ? <input type="hidden" name="cohort_id" value={fields.cohort_id} /> : null}
      <input type="hidden" name="resources" value={JSON.stringify(resources)} />
      <input type="hidden" name="quiz_questions" value={JSON.stringify(questions)} />
      <div className="rl-field-grid">
        <Field label="Cohort">
          {task ? <input value={task.cohort_name} readOnly /> : select('cohort_id', cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>), { required: true })}
        </Field>
        <Field label="Activity type">{task?.kind === 'collaboration'
          ? <><input value="Collaboration" readOnly /><input type="hidden" name="kind" value="collaboration" /></>
          : select('kind', ['video', 'reading', 'practice', 'project', 'quiz'].map((kind) => <option key={kind} value={kind}>{kind}</option>))}</Field>
        <Field label="Title" wide>{input('title', { required: true, maxLength: 160 })}</Field>
        <Field label="Instructions" wide>
          <textarea name="instructions" value={fields.instructions} onChange={change} maxLength={10000} rows={5} />
        </Field>
        {fields.kind === 'collaboration' ? <><input type="hidden" name="submission_mode" value="submit" /><Field label="Student response"><input value="Shared team submission" readOnly /></Field></>
          : fields.kind === 'quiz' ? <><input type="hidden" name="submission_mode" value="complete" /><Field label="Student response"><input value="Submit quiz answers" readOnly /></Field></>
          : <Field label="Student response">{select('submission_mode', <><option value="complete">Mark complete</option><option value="submit">Submit work</option></>)}</Field>}
        <Field label="Publication">{select('status', <><option value="draft">Draft</option><option value="published">Published</option>
          {task && task.status !== 'draft' ? <option value="cancelled">Cancelled</option> : null}</>)}</Field>
        <Field label="Opens on">{input('release_date', { type: 'date', required: true })}</Field>
        <Field label="Opens at">{input('release_time', { type: 'time', required: true })}</Field>
        <Field label="Due date" hint="Required for submitted work.">{input('due_date', { type: 'date', required: fields.submission_mode === 'submit' })}</Field>
        <Field label="Due time">{input('due_time', { type: 'time', required: fields.submission_mode === 'submit' || Boolean(fields.due_date) })}</Field>
      </div>
      <p className="rl-muted">Dates and times use {cohort?.time_zone || 'the cohort timezone'}. Published activities open at the selected time.</p>
      {fields.kind === 'quiz' ? <fieldset className="rl-form-section">
        <legend>Quiz questions</legend>
        {questions.map((question, index) => <div className="rl-form-section" key={index}>
          <Field label={'Question ' + (index + 1)}><input value={question.question} maxLength={500}
            onChange={(e) => setQuestions((old) => old.map((q, i) => i === index ? { ...q, question: e.target.value } : q))} /></Field>
          {question.options.map((option, optionIndex) => <Field key={optionIndex} label={'Option ' + (optionIndex + 1)}>
            <input value={option} maxLength={300} onChange={(e) => setQuestions((old) => old.map((q, i) => i === index
              ? { ...q, options: q.options.map((o, n) => n === optionIndex ? e.target.value : o) } : q))} />
          </Field>)}
          <Field label="Correct option"><select value={question.correct} onChange={(e) => setQuestions((old) => old.map((q, i) =>
            i === index ? { ...q, correct: Number(e.target.value) } : q))}>
            {question.options.map((_, n) => <option key={n} value={n}>Option {n + 1}</option>)}
          </select></Field>
          {questions.length > 1 ? <button className="rl-text-button" type="button" onClick={() => setQuestions((old) => old.filter((_, i) => i !== index))}>Remove question</button> : null}
        </div>)}
        {questions.length < 30 ? <button className="rl-outline-button" type="button" onClick={() => setQuestions((old) =>
          [...old, { question: '', options: ['', '', ''], correct: 0 }])}>Add question</button> : null}
      </fieldset> : null}
      <fieldset className="rl-form-section">
        <legend>Resource links</legend>
        <p className="rl-muted">Video activities need a YouTube link before publication.</p>
        {fields.kind === 'video' ? <>
          <Field label="Suggested viewing time in minutes">{input('suggested_minutes', { type: 'number', min: 1, max: 480 })}</Field>
          <Field label="Text alternative" hint="Optional notes or a transcript for students who need one.">
            <textarea name="text_alternative" value={fields.text_alternative} onChange={change} maxLength={10000} rows={4} />
          </Field>
        </> : null}
        {resources.map((item, index) => (
          <div className="rl-resource-fields" key={index}>
            <Field label="Link label"><input value={item.label} onChange={(e) => resourceChange(index, 'label', e.target.value)} maxLength={120} /></Field>
            <Field label="Web address"><input type="url" value={item.url} onChange={(e) => resourceChange(index, 'url', e.target.value)} maxLength={2048} /></Field>
            <button className="rl-text-button" type="button" onClick={() => setResources((old) => old.filter((_, i) => i !== index))}>Remove</button>
          </div>
        ))}
        {resources.length < 6 ? <button className="rl-outline-button" type="button" onClick={() => setResources((old) => [...old, { label: '', url: '' }])}>Add resource link</button> : null}
      </fieldset>
      <fieldset className="rl-form-section">
        <legend>Grading</legend>
        <label className="rl-check"><input type="checkbox" name="graded" checked={fields.graded && fields.submission_mode === 'submit'}
          disabled={fields.submission_mode !== 'submit'} onChange={change} /> Grade submitted work</label>
        {fields.graded && fields.submission_mode === 'submit' ? <>
          <Field label="Rubric criteria" hint="Optional. Enter one criterion and weight per line. Weights must total 100." wide>
            <textarea name="rubric" value={fields.rubric} onChange={change} rows={5} placeholder="Copywriting = 20" />
          </Field>
          <button className="rl-outline-button" type="button" onClick={() => setFields((old) => ({
            ...old, rubric: CAPSTONE_RUBRIC.map((item) => item.label + ' = ' + item.weight).join('\n'),
          }))}>Use Digital Marketing capstone rubric</button>
        </> : null}
      </fieldset>
      {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
      <div><button className="rl-button" type="submit" disabled={pending}>{pending ? 'Saving…' : task ? 'Save activity' : 'Create activity'}</button></div>
    </form>
  );
}

export function ReviewForm({ submission }) {
  const [state, action, pending] = useActionState(reviewLearningSubmissionAction, null);
  const snapshot = submission.task_snapshot;
  const [outcome, setOutcome] = useState(submission.review_state === 'returned' ? 'returned' : 'reviewed');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [score, setScore] = useState(submission.score == null ? '' : String(submission.score));
  const [scores, setScores] = useState((snapshot.rubric || []).map((_, index) => String(submission.criterion_scores?.[index] ?? '')));
  return (
    <form className="rl-form" action={action}>
      <input type="hidden" name="task_id" value={submission.task_id} />
      <input type="hidden" name="submission_id" value={submission.id} />
      <input type="hidden" name="criterion_scores" value={JSON.stringify(scores.map((s) => s === '' ? null : Number(s)))} />
      <Field label="Review outcome">
        <select name="review_state" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="reviewed">Review and complete</option><option value="returned">Return for revision</option>
        </select>
      </Field>
      {outcome === 'returned' ? <div className="rl-field-grid">
        <Field label="Revised due date" hint="Optional, in the cohort timezone."><input name="revised_due_date" type="date" defaultValue={submission.revised_due_date || ''} /></Field>
        <Field label="Revised due time"><input name="revised_due_time" type="time" defaultValue={submission.revised_due_time || ''} /></Field>
      </div> : null}
      {outcome === 'reviewed' ? snapshot.graded && snapshot.rubric?.length ? <>
        <div className="rl-field-grid">
          {snapshot.rubric.map((item, index) => <Field key={index} label={item.label + ' (' + item.weight + '%)'}>
            <input type="number" min="0" max="100" step="0.01" required value={scores[index]}
              onChange={(e) => setScores((old) => old.map((s, i) => i === index ? e.target.value : s))} />
          </Field>)}
        </div>
        <button className="rl-text-button" type="button" onClick={() => setScores(snapshot.rubric.map(() => '100'))}>Give full marks</button>
      </> : <Field label="Score (0–100%)" hint="100% gives full marks.">
        <input name="score" type="number" min="0" max="100" step="0.01" required value={score} onChange={(e) => setScore(e.target.value)} />
        <button className="rl-text-button" type="button" onClick={() => setScore('100')}>Give full marks</button>
      </Field> : null}
      <Field label="Feedback for the student" wide>
        <textarea name="feedback" required maxLength={10000} rows={5} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      </Field>
      {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
      <div><button className="rl-button" disabled={pending}>{pending ? 'Saving…' : 'Save review'}</button></div>
    </form>
  );
}

export function CompletionReviewForm({ taskId, completion }) {
  const [state, action, pending] = useActionState(reviewLearningCompletionAction, null);
  const [score, setScore] = useState(completion.score == null ? '' : String(completion.score));
  const [feedback, setFeedback] = useState(completion.feedback || '');
  return <form className="rl-form rl-completion-review" action={action}>
    <input type="hidden" name="task_id" value={taskId} />
    <input type="hidden" name="student_user_id" value={completion.student_user_id} />
    <div className="rl-field-grid">
      <Field label="Score (0–100%)" hint="100% gives full marks.">
        <input name="score" type="number" min="0" max="100" step="0.01" required value={score} onChange={(event) => setScore(event.target.value)} />
        <button className="rl-text-button" type="button" onClick={() => setScore('100')}>Give full marks</button>
      </Field>
      <Field label="Review status"><input value={completion.review_state === 'reviewed' ? 'Reviewed' : 'Waiting for review'} readOnly /></Field>
    </div>
    <Field label="Feedback for the student" wide>
      <textarea name="feedback" required maxLength={10000} rows={4} value={feedback} onChange={(event) => setFeedback(event.target.value)} />
    </Field>
    {state?.error ? <p className="rl-error" role="alert">{state.error}</p> : null}
    {state?.success ? <p className="rl-success" role="status">Score and feedback saved for the student.</p> : null}
    <button className="rl-outline-button" type="submit" disabled={pending}>{pending ? 'Saving…' : completion.review_state === 'reviewed' ? 'Update review' : 'Save score and feedback'}</button>
  </form>;
}
