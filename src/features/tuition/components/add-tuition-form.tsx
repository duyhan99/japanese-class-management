'use client';

import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { createTuition } from '../actions';
import { MAX_REASON_LENGTH } from '../logic';

const t = vi.tuition.add;

/** One record for one enrollment and month (OD-01: amount typed or suggested). */
export function AddTuitionForm({
  month,
  options,
}: {
  month: string;
  options: { id: string; label: string; active: boolean }[];
}) {
  const [state, action, pending] = useActionState(createTuition, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string) => state.values?.[k] ?? '';
  if (options.length === 0)
    return (
      <>
        <FormMessage state={state} />
        <p className="text-sm text-muted-foreground">{t.none}</p>
      </>
    );
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      <Field idPrefix={uid} name="enrollmentId" label={t.enrollment} error={err.enrollmentId}>
        {(a) => (
          <select {...a} defaultValue={val('enrollmentId')} className={ui.input}>
            <option value="">{t.placeholder}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.active
                  ? o.label
                  : `${o.label} (${vi.enrollments.status.withdrawn} / ${vi.enrollments.status.completed})`}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field idPrefix={uid} name="amount" label={t.amount} hint={t.amountHint} error={err.amount}>
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              autoComplete="off"
              defaultValue={val('amount')}
              className={ui.input}
            />
          )}
        </Field>
        <Field idPrefix={uid} name="note" label={t.note} error={err.note}>
          {(a) => (
            <input
              {...a}
              maxLength={MAX_REASON_LENGTH}
              autoComplete="off"
              defaultValue={val('note')}
              className={ui.input}
            />
          )}
        </Field>
      </div>
      <button type="submit" disabled={pending} className={`${ui.btnSecondary} self-start`}>
        {pending ? t.submitting : t.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
