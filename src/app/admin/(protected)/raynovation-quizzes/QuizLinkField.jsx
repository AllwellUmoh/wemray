'use client';

export default function QuizLinkField({ id, value }) {
  return (
    <input
      id={id}
      readOnly
      value={value}
      onFocus={(event) => event.currentTarget.select()}
      aria-label="Student quiz link"
    />
  );
}
