'use client';

import { useActionState } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { DateInput } from '@/components/ui/date-picker';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { createClass, updateClass } from '../actions';
import { DEFAULT_CAPACITY, MAX_CAPACITY } from '../logic';
import type { ClassItem, LocationOption } from '../queries';

const f = vi.classes.form;

export function ClassForm({
  klass,
  locations,
  readOnly = false,
}: {
  klass?: ClassItem;
  locations: LocationOption[];
  readOnly?: boolean;
}) {
  const [state, action, pending] = useActionState(
    klass ? updateClass : createClass,
    initialFormState,
  );
  const err = state.fieldErrors ?? {};
  // After a failed submit, show what was typed (React resets the form).
  const val = (k: string, fallback: string | number | null | undefined) =>
    state.values?.[k] ?? (fallback === null || fallback === undefined ? '' : String(fallback));
  // OD-07: a new class pre-fills 10; an existing one shows its value (empty = unlimited).
  const capacityDefault = klass ? klass.capacity : DEFAULT_CAPACITY;

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {klass ? <input type="hidden" name="classId" value={klass.id} /> : null}
      {readOnly ? <p className={ui.alertError}>{f.archivedReadOnly}</p> : null}
      <fieldset disabled={readOnly || pending} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
          <Field name="code" label={f.code} hint={f.codeHint} error={err.code}>
            {(a) => (
              <input
                {...a}
                required
                maxLength={20}
                autoComplete="off"
                autoCapitalize="characters"
                defaultValue={val('code', klass?.code)}
                className={`${ui.input} uppercase`}
              />
            )}
          </Field>
          <Field name="name" label={f.name} error={err.name}>
            {(a) => (
              <input
                {...a}
                required
                maxLength={100}
                autoComplete="off"
                defaultValue={val('name', klass?.name)}
                className={ui.input}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field name="level" label={f.level} hint={f.levelHint} error={err.level}>
            {(a) => (
              <input
                {...a}
                maxLength={50}
                autoComplete="off"
                defaultValue={val('level', klass?.level)}
                className={ui.input}
              />
            )}
          </Field>
          <Field name="capacity" label={f.capacity} hint={f.capacityHint} error={err.capacity}>
            {(a) => (
              <input
                {...a}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CAPACITY}
                step={1}
                defaultValue={val('capacity', capacityDefault)}
                className={ui.input}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field name="startDate" label={f.startDate} error={err.startDate}>
            {(a) => (
              <DateInput
                {...a}
                defaultValue={val('startDate', klass?.startDate)}
                className={ui.input}
              />
            )}
          </Field>
          <Field name="endDate" label={f.endDate} error={err.endDate}>
            {(a) => (
              <DateInput
                {...a}
                defaultValue={val('endDate', klass?.endDate)}
                className={ui.input}
              />
            )}
          </Field>
        </div>
        <Field name="locationId" label={f.location} error={err.locationId}>
          {(a) => (
            <select {...a} defaultValue={val('locationId', klass?.locationId)} className={ui.input}>
              <option value="">{f.noLocation}</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.isActive ? l.name : f.inactiveLocation(l.name)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          name="meetingUrl"
          label={f.meetingUrl}
          hint={f.meetingUrlHint}
          error={err.meetingUrl}
        >
          {(a) => (
            <input
              {...a}
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://meet.google.com/…"
              defaultValue={val('meetingUrl', klass?.meetingUrl)}
              className={ui.input}
            />
          )}
        </Field>
        <Field name="description" label={f.description} error={err.description}>
          {(a) => (
            <textarea
              {...a}
              rows={3}
              maxLength={2000}
              defaultValue={val('description', klass?.description)}
              className={`${ui.input} h-auto py-2.5`}
            />
          )}
        </Field>
        {readOnly ? null : (
          <button type="submit" className={`${ui.btnPrimary} self-start`}>
            {klass ? (pending ? f.saving : f.save) : pending ? f.creating : f.create}
          </button>
        )}
      </fieldset>
      <FormMessage state={state} />
    </form>
  );
}
