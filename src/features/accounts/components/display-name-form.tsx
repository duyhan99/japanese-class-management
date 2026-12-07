'use client';

import { useActionState } from 'react';

import { Field } from '@/components/shared/field';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { updateMyDisplayName, type NameActionState } from '../actions';

const a = vi.teacher.account;
const initial: NameActionState = { ok: false, message: null };

/** The teacher renames herself (profiles.display_name); shown in the sidebar and greeting. */
export function DisplayNameForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(updateMyDisplayName, initial);
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <Field name="displayName" label={a.name} hint={a.nameHint} error={state.error}>
        {(x) => (
          <input
            {...x}
            required
            maxLength={100}
            autoComplete="name"
            defaultValue={displayName}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? a.saving : a.save}
      </button>
      {state.message ? (
        <p
          role={state.ok ? 'status' : 'alert'}
          className={state.ok ? ui.alertSuccess : ui.alertError}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
