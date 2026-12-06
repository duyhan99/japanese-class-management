'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { cancelSession, deleteSession } from '../actions';
import { MAX_REASON_LENGTH } from '../logic';

import { SessionForm, type SessionDefaults } from './session-form';

const t = vi.schedule.session;

/** Edit / reschedule, cancel with a reason (AC5.4), delete a future session made by mistake. */
export function SessionActions({
  sessionId,
  defaults,
  locations,
  canDelete,
}: {
  sessionId: string;
  defaults: SessionDefaults;
  locations: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const [cState, cAction, cPending] = useActionState(cancelSession, initialFormState);
  const [dState, dAction, dPending] = useActionState(deleteSession, initialFormState);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start gap-2">
        <details className="w-full sm:w-auto">
          <summary className={`${ui.btnSecondary} h-9 cursor-pointer list-none`}>{t.edit}</summary>
          <div className="mt-3">
            <SessionForm
              mode="edit"
              sessionId={sessionId}
              defaults={defaults}
              locations={locations}
            />
          </div>
        </details>
        <details className="w-full sm:w-auto">
          <summary className={`${ui.btnSecondary} h-9 cursor-pointer list-none`}>
            {t.cancel}
          </summary>
          <form action={cAction} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="sessionId" value={sessionId} />
            <label className={ui.label}>
              {t.reason}
              <input
                name="reason"
                required
                maxLength={MAX_REASON_LENGTH}
                autoComplete="off"
                placeholder={t.reasonPlaceholder}
                className={ui.input}
              />
            </label>
            {cState.fieldErrors?.reason ? (
              <p className="text-sm text-danger">{cState.fieldErrors.reason}</p>
            ) : null}
            <button
              type="submit"
              disabled={cPending}
              className={`${ui.btnSecondary} self-start text-danger`}
            >
              {cPending ? t.cancelling : t.cancelConfirm}
            </button>
            <FormMessage state={cState} />
          </form>
        </details>
        {canDelete ? (
          <form
            action={dAction}
            onSubmit={(ev) => {
              if (!window.confirm(t.deleteConfirm)) ev.preventDefault();
            }}
          >
            <input type="hidden" name="sessionId" value={sessionId} />
            <button
              type="submit"
              disabled={dPending}
              className={`${ui.btnSecondary} h-9 text-danger`}
            >
              {t.delete}
            </button>
          </form>
        ) : null}
      </div>
      {dState.ok ? null : <FormMessage state={dState} />}
    </div>
  );
}
