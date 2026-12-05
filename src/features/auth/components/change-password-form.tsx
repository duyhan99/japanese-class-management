'use client';

import { useActionState, useState } from 'react';

import { PasswordInput } from '@/components/shared/password-input';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { changePassword, type FormState } from '../actions';
import { PASSWORD_MIN_LENGTH } from '../logic';

const initialState: FormState = { error: null };

function Rule({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li
      className={`flex items-center gap-2 text-sm ${met ? 'text-success' : 'text-muted-foreground'}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={met ? 2.4 : 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {met ? <path d="M5 12l5 5 9-10" /> : <circle cx="12" cy="12" r="7" />}
      </svg>
      <span>{children}</span>
      <span className="sr-only">{met ? '✓' : ''}</span>
    </li>
  );
}

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, initialState);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <PasswordInput
        name="password"
        autoComplete="new-password"
        label={vi.changePassword.newPassword}
        onValueChange={setPassword}
      />
      <ul className="flex flex-col gap-2 rounded-xl bg-brand-soft p-3.5" aria-live="polite">
        <Rule met={password.length >= PASSWORD_MIN_LENGTH}>{vi.changePassword.ruleLength}</Rule>
        <Rule met={password.length > 0 && password === confirm}>{vi.changePassword.ruleMatch}</Rule>
      </ul>
      <PasswordInput
        name="confirm"
        autoComplete="new-password"
        label={vi.changePassword.confirmPassword}
        onValueChange={setConfirm}
      />
      {state.error ? (
        <p role="alert" className={ui.alertError}>
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} mt-1`}>
        {pending ? vi.changePassword.saving : vi.changePassword.submit}
      </button>
    </form>
  );
}
