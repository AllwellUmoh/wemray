'use client';

import { useState } from 'react';

export default function QuizShareMessage({ message }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  async function copyMessage() {
    let didCopy = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(message);
      didCopy = true;
    } catch {
      let field;
      try {
        field = document.createElement('textarea');
        field.value = message;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        didCopy = document.execCommand('copy');
      } catch {
        didCopy = false;
      } finally {
        field?.remove();
      }
    }
    setCopied(didCopy);
    setCopyError(didCopy ? '' : 'Select the announcement text above and copy it manually.');
    if (didCopy) window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="ra-quiz-share">
      <label htmlFor="ra-quiz-share-message">Ready-to-send WhatsApp announcement</label>
      <textarea id="ra-quiz-share-message" value={message} readOnly rows={4} onFocus={(event) => event.target.select()} />
      <button className="btn btn-secondary" type="button" onClick={copyMessage}>
        {copied ? 'Copied' : 'Copy announcement'}
      </button>
      <span role="status" aria-live="polite">{copied ? 'Announcement copied.' : copyError}</span>
    </div>
  );
}
