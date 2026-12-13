'use client';

import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { DateInput } from '@/components/ui/date-picker';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { bulkCancelSessions } from '../actions';
import { MAX_REASON_LENGTH } from '../logic';

const t = vi.schedule.bulk;

/** Cancel every scheduled session in a date range, e.g. a holiday (BR-SCH-09). */
export function BulkCancelForm({
  today,
  classes,
}: {
  today: string;
  classes: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(bulkCancelSessions, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string, d = '') => state.values?.[k] ?? d;
  return (
    <form
      action={action}
      noValidate
      onSubmit={(ev) => {
        if (!window.confirm(t.confirm)) ev.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <Field idPrefix={uid} name="classId" label={t.class} error={err.classId}>
        {(a) => (
          <select {...a} defaultValue={val('classId')} className={ui.input}>
            <option value="">{t.allClasses}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field idPrefix={uid} name="from" label={t.from} error={err.from}>
          {(a) => <DateInput {...a} defaultValue={val('from', today)} className={ui.input} />}
        </Field>
        <Field idPrefix={uid} name="to" label={t.to} error={err.to}>
          {(a) => <DateInput {...a} defaultValue={val('to', today)} className={ui.input} />}
        </Field>
      </div>
      <Field idPrefix={uid} name="reason" label={t.reason} error={err.reason}>
        {(a) => (
          <input
            {...a}
            type="text"
            maxLength={MAX_REASON_LENGTH}
            defaultValue={val('reason')}
            placeholder={vi.schedule.session.reasonPlaceholder}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnDanger} self-start`}>
        {pending ? t.submitting : t.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
