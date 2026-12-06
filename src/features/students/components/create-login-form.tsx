'use client';

import { useRouter } from 'next/navigation';
import { useActionState } from 'react';

import { ui } from '@/components/ui/styles';
import { TempPasswordNotice } from '@/features/accounts/components/temp-password-notice';
import { vi } from '@/lib/i18n/vi';

import { createLoginForStudent, type StudentActionState } from '../actions';
import { Field } from '@/components/shared/field';

const initial: StudentActionState = { ok: false, message: null };

export function CreateLoginForm({ studentId, email }: { studentId: string; email: string | null }) {
  const [state, action, pending] = useActionState(createLoginForStudent, initial);
  const router = useRouter();
  if (state.ok && state.tempPassword && state.message) {
    return (
      <div className="flex flex-col gap-3">
        <TempPasswordNotice message={state.message} password={state.tempPassword} />
        <button
          type="button"
          onClick={() => router.refresh()}
          className={`${ui.btnSecondary} self-start`}
        >
          {vi.common.done}
        </button>
      </div>
    );
  }
  const a = vi.students.account;
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <p className="text-muted-foreground">{a.none}</p>
      <input type="hidden" name="studentId" value={studentId} />
      <Field name="loginEmail" label={a.loginEmail} error={state.fieldErrors?.email}>
        {(x) => (
          <input
            {...x}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            defaultValue={state.values?.email ?? email ?? ''}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? a.creating : a.create}
      </button>
      {!state.ok && state.message ? (
        <p role="alert" className={ui.alertError}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
