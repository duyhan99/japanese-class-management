'use client';

import { useActionState } from 'react';

import { vi } from '@/lib/i18n/vi';

import { pingDatabase, type PingState } from '../actions';

const initialState: PingState = { ok: false, message: null };

export function PingButton() {
  const [state, formAction, pending] = useActionState(pingDatabase, initialState);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <button
        type="submit"
        disabled={pending}
        className="border-border h-11 rounded-md border px-4 font-medium disabled:opacity-60"
      >
        {pending ? vi.common.loading : vi.spike.runAction}
      </button>
      {state.message ? (
        <p role="status" className={state.ok ? 'text-sm' : 'text-destructive text-sm'}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
