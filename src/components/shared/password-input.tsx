'use client';

import { useId, useState } from 'react';

import { vi } from '@/lib/i18n/vi';

type Props = {
  name: string;
  autoComplete: 'current-password' | 'new-password';
  label: string;
  onValueChange?: (value: string) => void;
};

// The show/hide button sits outside <label> so the input's accessible name is just `label`.
export function PasswordInput({ name, autoComplete, label, onValueChange }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="flex h-11 items-center rounded-control border border-input bg-card pr-1 pl-3.5 focus-within:outline-2 focus-within:outline-primary">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          data-secret
          className="min-w-0 flex-1 bg-transparent text-base outline-none"
          onChange={(e) => onValueChange?.(e.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? vi.common.hidePassword : vi.common.showPassword}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((v) => !v)}
          className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-brand-soft"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {visible ? <path d="M4 4l16 16" /> : null}
          </svg>
        </button>
      </div>
    </div>
  );
}
