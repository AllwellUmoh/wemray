'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { formatLagosDateTime } from '@/lib/raynovation/quiz-schedule';

export default function QuizAvailableModal({ quiz }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const dismissalKey = `raynovation-quiz-alert-dismissed:${quiz.slug}`;

  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(dismissalKey, '1');
    } catch {
      // Keep the modal dismissible when storage is unavailable.
    }
    setOpen(false);
    window.dispatchEvent(new Event('raynovation-quiz-alert-dismissed'));
  }, [dismissalKey]);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(dismissalKey)) return;
    } catch {
      // Show the alert when storage is unavailable.
    }
    setOpen(true);
  }, [dismissalKey]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        dismiss();
        return;
      }
      if (event.key !== 'Tab') return;

      const controls = dialogRef.current?.querySelectorAll('a[href], button:not([disabled])');
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, dismiss]);

  if (!open) return null;

  const closesAt = quiz.closesAt ? formatLagosDateTime(quiz.closesAt) : 'When the quiz window closes';
  const durationMinutes = Math.ceil(quiz.durationSeconds / 60);

  return (
    <div
      className="ryst-quiz-alert-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <section
        ref={dialogRef}
        className="ryst-quiz-alert-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ryst-quiz-alert-title"
        aria-describedby="ryst-quiz-alert-description"
      >
        <button
          ref={closeButtonRef}
          className="ryst-quiz-alert-close"
          type="button"
          aria-label="Close quiz alert"
          onClick={dismiss}
        >×</button>
        <span className="ryst-quiz-alert-brand" aria-hidden="true">R<small>1.0</small></span>
        <p className="ryst-eyebrow">RAYNOVATION ASSESSMENT</p>
        <h2 id="ryst-quiz-alert-title">Your quiz is available</h2>
        <p id="ryst-quiz-alert-description" className="ryst-quiz-alert-copy">
          {quiz.title} is open. Start your one timed attempt before the quiz window closes.
        </p>
        <div className="ryst-quiz-alert-deadline">
          <span>AVAILABLE UNTIL</span>
          <strong>{closesAt} <small>Nigeria time</small></strong>
        </div>
        <p className="ryst-quiz-alert-details">
          {quiz.questionCount} questions <span aria-hidden="true">·</span> {durationMinutes} minutes <span aria-hidden="true">·</span> one attempt
        </p>
        <Link className="ryst-primary-button ryst-quiz-alert-action" href={`/quiz/${quiz.slug}`} onClick={dismiss}>
          Go to the quiz
        </Link>
        <button className="ryst-quiz-alert-later" type="button" onClick={dismiss}>Maybe later</button>
      </section>
    </div>
  );
}
