'use client';

import { useActionState } from 'react';

import { vi } from '@/lib/i18n/vi';

import { signIn, type SignInState } from '../actions';

const initialState: SignInState = { error: null };

const inputClass =
  'border-border h-11 w-full rounded-md border px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{vi.auth.email}</span>
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{vi.auth.password}</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="bg-primary text-primary-foreground h-11 rounded-md font-medium disabled:opacity-60"
      >
        {pending ? vi.auth.signingIn : vi.auth.signIn}
      </button>
    </form>
  );
}
