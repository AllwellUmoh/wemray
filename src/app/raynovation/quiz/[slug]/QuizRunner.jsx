'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

const SUBJECTS = {
  computer: 'Computer knowledge',
  maths: 'Mathematics',
  english: 'English',
  problem_solving: 'Problem solving',
};

const TYPES = {
  single_choice: 'Choose one answer',
  true_false: 'True or false',
  multi_select: 'Select all correct answers',
  short_answer: 'Short answer',
};

function formatRemaining(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function hasAnswer(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  return typeof value === 'boolean';
}

export default function QuizRunner({ quiz, existingAttempt, studentName }) {
  const [phase, setPhase] = useState(existingAttempt ? 'loading' : quiz.status === 'published' ? 'ready' : 'closed');
  const [attempt, setAttempt] = useState(existingAttempt);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState(quiz.durationSeconds * 1000);
  const [saveState, setSaveState] = useState('saved');
  const [error, setError] = useState('');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  const saveVersion = useRef(0);
  const pendingAnswerSaves = useRef(new Map());
  const answersRef = useRef({});
  const questionsRef = useRef([]);
  const submitting = useRef(false);
  const autoSubmitAttempted = useRef(false);

  const loadAttempt = useCallback(async (attemptId) => {
    try {
      const response = await fetch(`/api/raynovation/quiz-attempts/${attemptId}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The quiz attempt could not be loaded.');
      const loadedAnswers = Object.fromEntries(
        (data.responses || []).map((item) => [String(item.question_id), item.answer]),
      );
      setAttempt(data.attempt);
      setQuestions(data.questions || []);
      setAnswers(loadedAnswers);
      questionsRef.current = data.questions || [];
      answersRef.current = loadedAnswers;
      setRemainingMs(Math.max(0, new Date(data.attempt.expires_at).getTime() - Date.now()));
      if (data.attempt.status === 'in_progress') setPhase('active');
      else setPhase('complete');
    } catch (loadError) {
      setError(loadError.message || 'The quiz attempt could not be loaded.');
      setPhase('load_error');
    }
  }, []);

  useEffect(() => {
    if (!existingAttempt?.id) return undefined;
    let active = true;
    async function restoreAttempt() {
      try {
        const response = await fetch(`/api/raynovation/quiz-attempts/${existingAttempt.id}`, { cache: 'no-store' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'The quiz attempt could not be loaded.');
        if (!active) return;
        const loadedAnswers = Object.fromEntries(
          (data.responses || []).map((item) => [String(item.question_id), item.answer]),
        );
        setAttempt(data.attempt);
        setQuestions(data.questions || []);
        setAnswers(loadedAnswers);
        questionsRef.current = data.questions || [];
        answersRef.current = loadedAnswers;
        setRemainingMs(Math.max(0, new Date(data.attempt.expires_at).getTime() - Date.now()));
        setPhase(data.attempt.status === 'in_progress' ? 'active' : 'complete');
      } catch (loadError) {
        if (!active) return;
        setError(loadError.message || 'The quiz attempt could not be loaded.');
        setPhase('load_error');
      }
    }
    restoreAttempt();
    return () => { active = false; };
  }, [existingAttempt?.id]);

  const startQuiz = async () => {
    setPhase('starting');
    setError('');
    try {
      const response = await fetch(`/api/raynovation/quizzes/${quiz.slug}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The quiz could not be started.');
      setAttempt(data.attempt);
      await loadAttempt(data.attempt.id);
    } catch (startError) {
      setError(startError.message || 'The quiz could not be started.');
      setPhase('ready');
    }
  };

  const enqueueAnswerSave = useCallback((question, value, version) => {
    const key = String(question.id);
    pendingAnswerSaves.current.delete(key);
    const pending = saveQueue.current.catch(() => {}).then(async () => {
      const response = await fetch(`/api/raynovation/quiz-attempts/${attempt.id}/responses`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, answer: value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Your answer could not be saved.');
      if (version === saveVersion.current) setSaveState('saved');
    });
    saveQueue.current = pending;
    pending.catch((saveError) => {
      if (version === saveVersion.current) {
        setSaveState('error');
        setError(saveError.message || 'Your answer could not be saved.');
      }
    });
    return pending;
  }, [attempt]);

  const saveAnswer = useCallback((question, value, delayMs = 0) => {
    const key = String(question.id);
    const nextAnswers = { ...answersRef.current, [key]: value };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    setSaveState('saving');
    setError('');
    const version = ++saveVersion.current;
    const previous = pendingAnswerSaves.current.get(key);
    if (previous) window.clearTimeout(previous.timer);
    if (delayMs > 0) {
      const timer = window.setTimeout(() => enqueueAnswerSave(question, value, version), delayMs);
      pendingAnswerSaves.current.set(key, { timer, question, value, version });
    } else {
      enqueueAnswerSave(question, value, version);
    }
  }, [enqueueAnswerSave]);

  const clearPendingAnswerTimers = useCallback(() => {
    for (const pending of pendingAnswerSaves.current.values()) {
      window.clearTimeout(pending.timer);
    }
    pendingAnswerSaves.current.clear();
  }, []);

  const submitQuiz = useCallback(async () => {
    if (!attempt?.id || submitting.current || phase !== 'active') return;
    submitting.current = true;
    setPhase('submitting');
    setError('');
    try {
      clearPendingAnswerTimers();
      await saveQueue.current.catch(() => {});
      const latestAnswers = answersRef.current;
      const answerBatch = questionsRef.current.flatMap((question) => {
        const questionId = String(question.id);
        return Object.hasOwn(latestAnswers, questionId)
          ? [{ questionId, answer: latestAnswers[questionId] }]
          : [];
      });
      if (answerBatch.length) {
        setSaveState('saving');
        const saveResponse = await fetch(`/api/raynovation/quiz-attempts/${attempt.id}/responses`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: answerBatch }),
        });
        const saveData = await saveResponse.json().catch(() => ({}));
        if (!saveResponse.ok) throw new Error(saveData.error || 'Your latest answers could not be saved. Please retry.');
        setSaveState('saved');
      }
      const response = await fetch(`/api/raynovation/quiz-attempts/${attempt.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The quiz could not be submitted.');
      setAttempt((current) => ({ ...current, ...data }));
      setPhase('complete');
      setConfirmSubmit(false);
    } catch (submitError) {
      if (attempt?.expires_at && new Date(attempt.expires_at).getTime() <= Date.now()) {
        await loadAttempt(attempt.id);
        return;
      }
      setError(submitError.message || 'The quiz could not be submitted. Please try again.');
      setSaveState('error');
      setPhase('active');
    } finally {
      submitting.current = false;
    }
  }, [attempt, clearPendingAnswerTimers, loadAttempt, phase]);

  useEffect(() => {
    if (phase !== 'active' || !attempt?.expires_at) return undefined;
    const update = () => {
      const milliseconds = Math.max(0, new Date(attempt.expires_at).getTime() - Date.now());
      setRemainingMs(milliseconds);
      if (milliseconds <= 0 && !autoSubmitAttempted.current) {
        autoSubmitAttempted.current = true;
        submitQuiz();
      }
    };
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [attempt?.expires_at, phase, submitQuiz]);

  const answeredCount = useMemo(() => Object.values(answers).filter(hasAnswer).length, [answers]);
  const currentQuestion = questions[currentIndex];

  if (phase === 'closed') {
    return (
      <section className="ryst-quiz-card ryst-quiz-intro">
        <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
        <h1>{quiz.title}</h1>
        <p>{quiz.status === 'scheduled'
          ? `This quiz opens ${quiz.opensAtLabel} Nigeria time.`
          : 'This quiz is closed to new attempts. Students who already started can finish their timed attempt.'}</p>
        <Link className="ryst-quiz-secondary" href="/raynovation/student">Back to student dashboard</Link>
      </section>
    );
  }

  if (phase === 'ready' || phase === 'starting') {
    return (
      <section className="ryst-quiz-card ryst-quiz-intro">
        <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
        <h1>{quiz.title}</h1>
        <p>{quiz.description}</p>
        <div className="ryst-quiz-facts">
          <div><strong>{quiz.questionCount || 60}</strong><span>questions</span></div>
          <div><strong>{Math.ceil(quiz.durationSeconds / 60)} min</strong><span>time limit</span></div>
          <div><strong>1</strong><span>attempt only</span></div>
        </div>
        <div className="ryst-quiz-instructions">
          <h2>Before you begin</h2>
          <ul>
            <li>Your time starts when you begin and cannot be paused.</li>
            <li>Your answers save as you work. If you reconnect, return to this page to continue.</li>
            <li>You can move between questions and change an answer before submitting.</li>
            <li>When time runs out, the answers saved so far are submitted automatically.</li>
            <li>This account can make one attempt only. Submitting or timing out uses it.</li>
          </ul>
        </div>
        {error ? <p className="ryst-alert" role="alert">{error}</p> : null}
        <button className="ryst-primary-button" type="button" onClick={startQuiz} disabled={phase === 'starting'}>
          {phase === 'starting' ? 'Starting quiz…' : 'Start quiz'}
        </button>
        <p className="ryst-quiz-account">Signed in as {studentName}</p>
      </section>
    );
  }

  if (phase === 'loading' || phase === 'load_error') {
    return (
      <section className="ryst-quiz-card ryst-quiz-intro" aria-live="polite">
        <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
        <h1>{phase === 'loading' ? 'Loading your quiz…' : 'We could not load your quiz'}</h1>
        {error ? <p className="ryst-alert" role="alert">{error}</p> : null}
        {phase === 'load_error' && (attempt?.id || existingAttempt?.id)
          ? <button className="ryst-primary-button" type="button" onClick={() => loadAttempt(attempt?.id || existingAttempt.id)}>Retry</button>
          : null}
      </section>
    );
  }

  if (phase === 'complete') {
    const score = Number(attempt?.score ?? 0);
    const possible = Number(attempt?.possible_score ?? attempt?.possibleScore ?? 60);
    const percent = possible > 0 ? Math.round(score / possible * 100) : 0;
    return (
      <section className="ryst-quiz-card ryst-quiz-result" aria-live="polite">
        <span className="ryst-success-mark" aria-hidden="true">✓</span>
        <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
        <h1>{attempt?.status === 'expired' ? 'Time is up' : 'Quiz submitted'}</h1>
        <p>Your attempt is recorded. This account cannot start another attempt for this quiz.</p>
        <div className="ryst-quiz-score"><strong>{score}<small>/{possible}</small></strong><span>{percent}%</span></div>
        <p className="ryst-quiz-result-note">Your score is recorded with your student account.</p>
        <Link className="ryst-primary-button ryst-quiz-button-link" href="/raynovation/student">Return to dashboard</Link>
      </section>
    );
  }

  if (phase === 'submitting') {
    return (
      <section className="ryst-quiz-card ryst-quiz-intro" aria-live="polite">
        <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
        <h1>Submitting your answers…</h1>
        <p>Please keep this page open until your result appears.</p>
      </section>
    );
  }

  if (!currentQuestion) {
    return <section className="ryst-quiz-card"><p>The quiz questions could not be loaded.</p></section>;
  }

  const currentAnswer = answers[String(currentQuestion.id)];
  const isLast = currentIndex === questions.length - 1;

  return (
    <main className="ryst-quiz-layout">
      <header className="ryst-quiz-top">
        <div>
          <Link href="/raynovation/student" className="ryst-quiz-back">← Student dashboard</Link>
          <span className="ryst-eyebrow">RAYNOVATION 1.0 · GENERAL SKILLS</span>
          <h1>{quiz.title}</h1>
        </div>
        <div className={`ryst-quiz-timer${remainingMs <= 60_000 ? ' is-low' : ''}`} aria-live="off">
          <span>TIME LEFT</span><strong>{formatRemaining(remainingMs)}</strong>
        </div>
      </header>

      <div className="ryst-quiz-progress" aria-label={`${answeredCount} of ${questions.length} answered`}>
        <div><span style={{ width: `${questions.length ? answeredCount / questions.length * 100 : 0}%` }} /></div>
        <p><strong>{answeredCount}</strong> of {questions.length} answered <span>·</span> Saved automatically</p>
      </div>

      <div className="ryst-quiz-workspace">
        <section className="ryst-quiz-card ryst-quiz-question" aria-labelledby="ryst-quiz-question-title">
          <div className="ryst-quiz-question-meta">
            <span>Question {currentIndex + 1} of {questions.length}</span>
            <span>{SUBJECTS[currentQuestion.subject] || 'General knowledge'}</span>
          </div>
          <h2 id="ryst-quiz-question-title">{currentQuestion.prompt}</h2>
          <p className="ryst-quiz-type">{TYPES[currentQuestion.question_type]}</p>

          {currentQuestion.question_type === 'single_choice' ? (
            <div className="ryst-quiz-options" role="radiogroup" aria-labelledby="ryst-quiz-question-title">
              {currentQuestion.options.map((option) => (
                <label className={`ryst-quiz-option${currentAnswer === option.id ? ' selected' : ''}`} key={option.id}>
                  <input type="radio" name={`question-${currentQuestion.id}`} value={option.id}
                    checked={currentAnswer === option.id} onChange={() => saveAnswer(currentQuestion, option.id)} />
                  <span className="ryst-quiz-option-key">{option.id.toUpperCase()}</span><span>{option.label}</span>
                </label>
              ))}
            </div>
          ) : null}

          {currentQuestion.question_type === 'true_false' ? (
            <div className="ryst-quiz-options" role="radiogroup" aria-labelledby="ryst-quiz-question-title">
              {[['true', 'True'], ['false', 'False']].map(([value, label]) => (
                <label className={`ryst-quiz-option${currentAnswer === (value === 'true') ? ' selected' : ''}`} key={value}>
                  <input type="radio" name={`question-${currentQuestion.id}`} value={value}
                    checked={currentAnswer === (value === 'true')} onChange={() => saveAnswer(currentQuestion, value === 'true')} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          ) : null}

          {currentQuestion.question_type === 'multi_select' ? (
            <div className="ryst-quiz-options" aria-labelledby="ryst-quiz-question-title">
              {currentQuestion.options.map((option) => {
                const selected = Array.isArray(currentAnswer) && currentAnswer.includes(option.id);
                return (
                  <label className={`ryst-quiz-option${selected ? ' selected' : ''}`} key={option.id}>
                    <input type="checkbox" value={option.id} checked={selected}
                      onChange={(event) => {
                        const selectedValues = Array.isArray(currentAnswer) ? currentAnswer : [];
                        const next = event.target.checked
                          ? [...selectedValues, option.id]
                          : selectedValues.filter((value) => value !== option.id);
                        saveAnswer(currentQuestion, next);
                      }} />
                    <span className="ryst-quiz-option-key">{option.id.toUpperCase()}</span><span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          ) : null}

          {currentQuestion.question_type === 'short_answer' ? (
            <label className="ryst-quiz-short-answer">
              <span>Your answer</span>
              <input type="text" maxLength={256} value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChange={(event) => saveAnswer(currentQuestion, event.target.value, 350)} autoComplete="off" />
            </label>
          ) : null}

          <div className="ryst-quiz-question-footer">
            <span className={`ryst-quiz-save-state save-${saveState}`} aria-live="polite">
              {saveState === 'saving' ? 'Saving answer…' : saveState === 'error' ? 'Answer not saved' : 'Answer saved'}
            </span>
            <span>1 point</span>
          </div>
          {error ? <p className="ryst-alert" role="alert">{error}</p> : null}
          <div className="ryst-quiz-controls">
            <button className="ryst-quiz-secondary" type="button" onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))} disabled={currentIndex === 0}>Previous</button>
            {isLast ? (
              <button className="ryst-primary-button" type="button" onClick={() => setConfirmSubmit(true)}>Review and submit</button>
            ) : (
              <button className="ryst-primary-button" type="button" onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}>Next question</button>
            )}
          </div>
        </section>

        <aside className="ryst-quiz-navigator" aria-label="Question navigation">
          <div><h2>Questions</h2><span>{answeredCount}/{questions.length}</span></div>
          <div className="ryst-quiz-number-grid">
            {questions.map((question, index) => (
              <button key={question.id} type="button"
                className={`${index === currentIndex ? 'current ' : ''}${hasAnswer(answers[String(question.id)]) ? 'answered' : ''}`}
                aria-label={`Question ${index + 1}${hasAnswer(answers[String(question.id)]) ? ', answered' : ', unanswered'}`}
                aria-current={index === currentIndex ? 'step' : undefined}
                onClick={() => setCurrentIndex(index)}>{index + 1}</button>
            ))}
          </div>
          <div className="ryst-quiz-legend"><span className="answered" /> Answered <span /> Unanswered</div>
          <button className="ryst-quiz-submit-link" type="button" onClick={() => setConfirmSubmit(true)}>Submit quiz</button>
        </aside>
      </div>

      {confirmSubmit ? (
        <div className="ryst-quiz-modal-backdrop" role="presentation">
          <section className="ryst-quiz-modal" role="dialog" aria-modal="true" aria-labelledby="ryst-quiz-submit-title">
            <span className="ryst-eyebrow">FINAL CHECK</span>
            <h2 id="ryst-quiz-submit-title">Submit this attempt?</h2>
            <p>You have answered {answeredCount} of {questions.length} questions. Unanswered questions will receive no points. You cannot restart after submitting.</p>
            <div className="ryst-quiz-controls">
              <button className="ryst-quiz-secondary" type="button" onClick={() => setConfirmSubmit(false)}>Keep working</button>
              <button className="ryst-primary-button" type="button" onClick={submitQuiz}>Submit quiz</button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
