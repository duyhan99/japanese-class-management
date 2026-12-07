'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { approveRequest, rejectRequest } from '../actions';
import { MAX_REASON_LENGTH } from '../logic';

const t = vi.enrollments.requests;

/** Approve (with the over-capacity confirmation, OD-07) or reject with a reason. */
export function RequestActions({ requestId, name }: { requestId: string; name: string }) {
  const [state, action, pending] = useActionState(approveRequest, initialFormState);
  const [rejState, rejAction, rejPending] = useActionState(rejectRequest, initialFormState);
  const busy = pending || rejPending;
  return (
    // data-leaving: the card around slides away while an action runs (globals.css).
    <div className="flex flex-col gap-2" data-leaving={busy || undefined}>
      <div className="flex flex-wrap items-start gap-2">
        <form action={action}>
          <input type="hidden" name="requestId" value={requestId} />
          <button type="submit" disabled={busy} className={`${ui.btnPrimary}`}>
            {pending ? t.approving : t.approve}
          </button>
        </form>
        <details>
          <summary className={`${ui.btnSecondary} cursor-pointer list-none`}>{t.reject}</summary>
          <form action={rejAction} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="requestId" value={requestId} />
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
            {rejState.fieldErrors?.reason ? (
              <p className="text-sm text-danger">{rejState.fieldErrors.reason}</p>
            ) : null}
            <button type="submit" disabled={busy} className={`${ui.btnDanger} self-start`}>
              {rejPending ? t.rejecting : t.rejectConfirm}
            </button>
          </form>
        </details>
      </div>
      <FormMessage state={state} />
      <FormMessage state={rejState} />
      {state.values?.confirm === '1' ? (
        <form action={action}>
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="allowOver" value="1" />
          <button type="submit" disabled={busy} className={ui.btnSecondary}>
            {t.overCapacity}
          </button>
        </form>
      ) : null}
    </div>
  );
}
