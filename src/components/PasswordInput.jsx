'use client';

import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput({ label = 'Password', id, ...inputProps }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="password-field">
      <label htmlFor={inputId}>{label}</label>
      <div className="password-field-control">
        <input {...inputProps} id={inputId} type={visible ? 'text' : 'password'} />
        <button
          type="button"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
