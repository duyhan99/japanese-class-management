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
      className={`flex items-center gap-2.5 text-sm ${met ? 'text-success' : 'text-muted-foreground'}`}
    >
      <span
        aria-hidden="true"
        className={`grid size-5.5 flex-none place-items-center rounded-full text-xs ${
          met ? 'bg-success-bg' : 'bg-neutral-bg'
        }`}
      >
        {met ? '✓' : '○'}
      </span>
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
      <ul className="flex flex-col gap-2 rounded-row bg-background px-3.5 py-3" aria-live="polite">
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
