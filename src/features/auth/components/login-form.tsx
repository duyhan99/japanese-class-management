'use client';

import { useActionState } from 'react';

import { Icon } from '@/components/shared/icon';
import { PasswordInput } from '@/components/shared/password-input';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { signIn, type FormState } from '../actions';

const initialState: FormState = { error: null };

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const message = state.error ?? notice ?? null;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <label className={ui.label}>
        {vi.auth.email}
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="ten@example.com"
          className={`${ui.input} font-normal`}
        />
      </label>
      <PasswordInput name="password" autoComplete="current-password" label={vi.auth.password} />
      {message ? (
        <p role="alert" className={ui.alertError}>
          {message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={ui.btnPrimary}>
        {pending ? vi.auth.signingIn : vi.auth.signIn}
      </button>
      <p className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <Icon name="chat" size={18} />
        {vi.auth.forgotPassword}
      </p>
    </form>
  );
}
