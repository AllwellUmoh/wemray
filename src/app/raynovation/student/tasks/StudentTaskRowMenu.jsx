'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, MoreHorizontal, SquareArrowOutUpRight } from 'lucide-react';

export default function StudentTaskRowMenu({ taskId, taskTitle }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = `student-task-options-${taskId}`;
  const href = '/student/tasks/' + taskId;

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  async function copyTaskLink() {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).toString());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return <div className="rl-task-row-menu-wrap" ref={rootRef}>
    <button
      ref={triggerRef}
      className="rl-task-more-button"
      type="button"
      aria-label={`More options for ${taskTitle}`}
      aria-expanded={open}
      aria-controls={menuId}
      onClick={() => { setOpen((value) => !value); setCopied(false); }}
    ><MoreHorizontal size={19} aria-hidden="true" /></button>
    {open ? <div className="rl-task-more-menu" id={menuId}>
      <Link href={href} onClick={() => setOpen(false)}><SquareArrowOutUpRight size={15} aria-hidden="true" />Open task</Link>
      <button type="button" onClick={copyTaskLink}>{copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? 'Link copied' : 'Copy task link'}</button>
    </div> : null}
  </div>;
}
