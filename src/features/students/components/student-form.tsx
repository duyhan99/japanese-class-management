'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { Icon } from '@/components/shared/icon';
import { ui } from '@/components/ui/styles';
import { TempPasswordNotice } from '@/features/accounts/components/temp-password-notice';
import { vi } from '@/lib/i18n/vi';

import { createStudent, updateStudent, type StudentActionState } from '../actions';
import { Field } from '@/components/shared/field';

/** Numbered group in the create form (design.md "/t/students/new"); plain in edit mode. */
function Step({
  n,
  title,
  show,
  locked = false,
  children,
}: {
  n: number;
  title: string;
  show: boolean;
  locked?: boolean;
  children: React.ReactNode;
}) {
  if (!show) return <>{children}</>;
  return (
    <fieldset className="flex flex-col gap-4 border-t border-border pt-5 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left mb-1 flex w-full items-center gap-2.5 text-base font-bold">
        <span
          aria-hidden="true"
          className="grid size-7 flex-none place-items-center rounded-full bg-brand-soft text-sm text-primary"
        >
          {n}
        </span>
        {title}
        {locked ? (
          <span className="text-muted-foreground">
            <Icon name="lock" size={16} />
          </span>
        ) : null}
      </legend>
      {children}
    </fieldset>
  );
}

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
      <Step n={1} title={f.steps.basic} show={mode === 'create'}>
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
      </Step>
      <Step n={2} title={f.steps.contact} show={mode === 'create'}>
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
              className={`${ui.input} read-only:bg-background`}
            />
          )}
        </Field>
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
      </Step>
      <Step n={3} title={f.steps.notes} show={mode === 'create'} locked>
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
      </Step>
      {mode === 'create' ? (
        <label className="flex min-h-14 items-center gap-3 rounded-row bg-brand-soft px-4 py-3 text-[15px] font-semibold text-brand-ink">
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
