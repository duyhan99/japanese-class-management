'use client';

import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { addSlot, endSlot } from '../actions';
import { WEEKDAYS } from '../logic';

const t = vi.schedule.slots;

export function AddSlotForm({
  classId,
  today,
  locations,
}: {
  classId: string;
  today: string;
  locations: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(addSlot, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string, d = '') => state.values?.[k] ?? d;
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="classId" value={classId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field idPrefix={uid} name="weekday" label={t.weekday} error={err.weekday}>
          {(a) => (
            <select {...a} defaultValue={val('weekday', '1')} className={ui.input}>
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {vi.schedule.weekdays[d]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field idPrefix={uid} name="startTime" label={t.startTime} error={err.startTime}>
          {(a) => (
            <input
              {...a}
              type="time"
              step={300}
              defaultValue={val('startTime', '18:00')}
              className={ui.input}
            />
          )}
        </Field>
        <Field idPrefix={uid} name="endTime" label={t.endTime} error={err.endTime}>
          {(a) => (
            <input
              {...a}
              type="time"
              step={300}
              defaultValue={val('endTime', '19:30')}
              className={ui.input}
            />
          )}
        </Field>
      </div>
      <Field idPrefix={uid} name="locationId" label={t.location} error={err.locationId}>
        {(a) => (
          <select
            {...a}
            defaultValue={val('locationId', locations[0]?.id ?? '')}
            className={ui.input}
          >
            <option value="">—</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          idPrefix={uid}
          name="effectiveFrom"
          label={t.effectiveFrom}
          error={err.effectiveFrom}
        >
          {(a) => (
            <input
              {...a}
              type="date"
              defaultValue={val('effectiveFrom', today)}
              className={ui.input}
            />
          )}
        </Field>
        <Field
          name="effectiveTo"
          label={t.effectiveTo}
          hint={t.effectiveToHint}
          error={err.effectiveTo}
        >
          {(a) => (
            <input {...a} type="date" defaultValue={val('effectiveTo')} className={ui.input} />
          )}
        </Field>
      </div>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? t.submitting : t.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/** Ends a slot (is_active = false; the row stays). Ended slots are no longer listed. */
export function EndSlotButton({ slotId, label }: { slotId: string; label: string }) {
  const [state, action, pending] = useActionState(endSlot, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(t.endConfirm)) ev.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="slotId" value={slotId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={t.endLabel(label)}
        className={ui.btnDanger}
      >
        {t.end}
      </button>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}
