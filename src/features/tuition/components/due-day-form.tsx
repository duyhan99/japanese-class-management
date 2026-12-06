'use client';

import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { setDueDay } from '../actions';

const t = vi.tuition.settings;

/** OD-23: the day of the month tuition is due. */
export function DueDayForm({ day }: { day: number }) {
  const [state, action, pending] = useActionState(setDueDay, initialFormState);
  const uid = useId();
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <Field idPrefix={uid} name="day" label={t.label} error={state.fieldErrors?.day}>
            {(a) => (
              <input
                {...a}
                type="number"
                inputMode="numeric"
                min={1}
                max={28}
                defaultValue={state.values?.day ?? String(day)}
                className={ui.input}
              />
            )}
          </Field>
        </div>
        <button type="submit" disabled={pending} className={ui.btnSecondary}>
          {pending ? t.saving : t.save}
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
