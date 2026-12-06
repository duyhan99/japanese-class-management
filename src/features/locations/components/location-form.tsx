'use client';

import { useActionState } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { createLocation, updateLocation } from '../actions';
import type { Location } from '../queries';

const f = vi.locations.form;

export function LocationForm({ location }: { location?: Location }) {
  const [state, action, pending] = useActionState(
    location ? updateLocation : createLocation,
    initialFormState,
  );
  const err = state.fieldErrors ?? {};
  // After a failed submit, show what was typed (React resets the form).
  const val = (k: string, fallback: string | null | undefined) =>
    state.values?.[k] ?? fallback ?? '';
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {location ? <input type="hidden" name="locationId" value={location.id} /> : null}
      <Field name="name" label={f.name} error={err.name}>
        {(a) => (
          <input
            {...a}
            required
            maxLength={100}
            autoComplete="off"
            defaultValue={val('name', location?.name)}
            className={ui.input}
          />
        )}
      </Field>
      <Field name="address" label={f.address} error={err.address}>
        {(a) => (
          <input
            {...a}
            maxLength={300}
            autoComplete="off"
            defaultValue={val('address', location?.address)}
            className={ui.input}
          />
        )}
      </Field>
      <Field name="mapUrl" label={f.mapUrl} hint={f.mapUrlHint} error={err.mapUrl}>
        {(a) => (
          <input
            {...a}
            type="url"
            inputMode="url"
            maxLength={2000}
            autoComplete="off"
            defaultValue={val('mapUrl', location?.mapUrl)}
            className={ui.input}
          />
        )}
      </Field>
      <Field name="notes" label={f.notes} error={err.notes}>
        {(a) => (
          <textarea
            {...a}
            rows={3}
            maxLength={1000}
            defaultValue={val('notes', location?.notes)}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {location ? (pending ? f.saving : f.save) : pending ? f.creating : f.create}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
