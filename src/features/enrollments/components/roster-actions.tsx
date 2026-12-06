'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { deleteEnrollment, withdrawEnrollment } from '../actions';
import { MAX_REASON_LENGTH } from '../logic';

const t = vi.enrollments.roster;

/** "Cho nghỉ" (OD-08): status Withdrawn, history kept, optional reason. */
export function WithdrawForm({ enrollmentId, name }: { enrollmentId: string; name: string }) {
  const [state, action, pending] = useActionState(withdrawEnrollment, initialFormState);
  return (
    <details className="group">
      <summary className={`${ui.btnSecondary} h-9 cursor-pointer list-none`}>{t.withdraw}</summary>
      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="enrollmentId" value={enrollmentId} />
        <label className={ui.label}>
          {t.reason(name)}
          <input
            name="reason"
            maxLength={MAX_REASON_LENGTH}
            autoComplete="off"
            placeholder={t.reasonPlaceholder}
            className={ui.input}
          />
        </label>
        {state.fieldErrors?.reason ? (
          <p className="text-sm text-danger">{state.fieldErrors.reason}</p>
        ) : null}
        <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
          {pending ? t.withdrawing : t.withdrawConfirm}
        </button>
        <FormMessage state={state} />
      </form>
    </details>
  );
}

/** Owner, 06-Dec-2026: hard delete of a student added by mistake (direct, still active). */
export function DeleteEnrollmentForm({
  enrollmentId,
  name,
}: {
  enrollmentId: string;
  name: string;
}) {
  const [state, action, pending] = useActionState(deleteEnrollment, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(t.deleteConfirm(name))) ev.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <button type="submit" disabled={pending} className={`${ui.btnSecondary} h-9 text-danger`}>
        {t.delete}
      </button>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}
