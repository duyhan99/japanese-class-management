'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { ui } from '@/components/ui/styles';
import { TempPasswordNotice } from '@/features/accounts/components/temp-password-notice';
import { vi } from '@/lib/i18n/vi';

import { createStudent, updateStudent, type StudentActionState } from '../actions';
import { Field } from '@/components/shared/field';

const initial: StudentActionState = { ok: false, message: null };
const f = vi.students.form;

export type StudentFormDefaults = {
  studentId?: string;
  fullName?: string;
  email?: string | null;
  /** Display form (0905 123 456). */
  phone?: string | null;
  dateOfBirth?: string | null;
  notes?: string | null;
  /** Edit mode: the record has a login, so the email cannot change here. */
  emailLocked?: boolean;
};

export function StudentForm({
  mode,
  defaults = {},
}: {
  mode: 'create' | 'edit';
  defaults?: StudentFormDefaults;
}) {
  const [state, action, pending] = useActionState(
    mode === 'create' ? createStudent : updateStudent,
    initial,
  );
  const err = state.fieldErrors ?? {};
  // After a failed submit, show what was typed (React resets the form).
  const typed = state.values;
  const val = (k: keyof StudentFormDefaults & string, fallback: string | null | undefined) =>
    typed?.[k] ?? fallback ?? '';

  if (mode === 'create' && state.tempPassword && state.message) {
    return (
      <div className="flex flex-col gap-4">
        <TempPasswordNotice message={state.message} password={state.tempPassword} />
        {state.studentId ? (
          <Link
            href={`/t/students/${state.studentId}`}
            className={`${ui.btnSecondary} self-start no-underline`}
          >
            {f.openProfile}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {defaults.studentId ? (
        <input type="hidden" name="studentId" value={defaults.studentId} />
      ) : null}
      <Field name="fullName" label={f.fullName} error={err.fullName}>
        {(a) => (
          <input
            {...a}
            required
            maxLength={100}
            autoComplete="off"
            defaultValue={val('fullName', defaults.fullName)}
            className={ui.input}
          />
        )}
      </Field>
      <Field
        name="email"
        label={f.email}
        hint={defaults.emailLocked ? f.emailLocked : f.emailHint}
        error={err.email}
      >
        {(a) => (
          <input
            {...a}
            type="email"
            maxLength={254}
            autoComplete="off"
            readOnly={defaults.emailLocked}
            defaultValue={val('email', defaults.email)}
            className={`${ui.input} read-only:bg-neutral-bg`}
          />
        )}
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field name="phone" label={f.phone} hint={f.phoneHint} error={err.phone}>
          {(a) => (
            <input
              {...a}
              type="tel"
              inputMode="tel"
              maxLength={20}
              autoComplete="off"
              defaultValue={val('phone', defaults.phone)}
              className={ui.input}
            />
          )}
        </Field>
        <Field name="dateOfBirth" label={f.dateOfBirth} error={err.dateOfBirth}>
          {(a) => (
            <input
              {...a}
              type="date"
              defaultValue={val('dateOfBirth', defaults.dateOfBirth)}
              className={ui.input}
            />
          )}
        </Field>
      </div>
      <Field name="notes" label={f.notes} hint={f.notesHint} error={err.notes}>
        {(a) => (
          <textarea
            {...a}
            rows={3}
            maxLength={2000}
            defaultValue={val('notes', defaults.notes)}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>
      {mode === 'create' ? (
        <label className="flex items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            name="createAccount"
            defaultChecked={typed?.createAccount === 'on'}
            className="size-5 accent-primary"
          />
          {f.createAccount}
        </label>
      ) : null}
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {mode === 'create' ? (pending ? f.creating : f.create) : pending ? f.saving : f.save}
      </button>
      {state.message ? (
        <p
          role={state.ok ? 'status' : 'alert'}
          className={state.ok ? ui.alertSuccess : ui.alertError}
        >
          {state.message}
        </p>
      ) : null}
      {!state.ok && state.studentId ? (
        <Link
          href={`/t/students/${state.studentId}`}
          className={`${ui.btnSecondary} self-start no-underline`}
        >
          {f.openProfile}
        </Link>
      ) : null}
    </form>
  );
}
