'use client';

import { useActionState } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { createStudentAccount, type AccountActionState } from '../actions';
import { TempPasswordNotice } from './temp-password-notice';

const initialState: AccountActionState = { ok: false, message: null };

export function CreateStudentForm() {
  const [state, formAction, pending] = useActionState(createStudentAccount, initialState);

  return (
    <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
      <h2 className="text-lg font-bold">{vi.accounts.create.heading}</h2>
      <form
        action={formAction}
        className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
        noValidate
      >
        <label className={ui.label}>
          {vi.accounts.create.fullName}
          <input
            name="fullName"
            required
            maxLength={100}
            autoComplete="off"
            className={`${ui.input} font-normal`}
          />
        </label>
        <label className={ui.label}>
          {vi.accounts.create.email}
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            className={`${ui.input} font-normal`}
          />
        </label>
        <button type="submit" disabled={pending} className={ui.btnPrimary}>
          {pending ? vi.accounts.create.submitting : vi.accounts.create.submit}
        </button>
      </form>
      {state.ok && state.tempPassword && state.message ? (
        <TempPasswordNotice message={state.message} password={state.tempPassword} />
      ) : null}
      {!state.ok && state.message ? (
        <p role="alert" className={ui.alertError}>
          {state.message}
        </p>
      ) : null}
    </section>
  );
}
