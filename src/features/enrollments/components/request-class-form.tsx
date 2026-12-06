'use client';

import { useActionState } from 'react';

import { Badge } from '@/components/shared/badge';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { cancelMyRequest, requestEnrollment } from '../actions';
import { MAX_REASON_LENGTH, type MyRequestView } from '../logic';

const t = vi.student.classes;

/** "Xin vào lớp" with an optional note, or the pending state with "Huỷ yêu cầu". */
export function RequestClassForm({ classId, view }: { classId: string; view: MyRequestView }) {
  const [req, reqAction, reqPending] = useActionState(requestEnrollment, initialFormState);
  const [can, canAction, canPending] = useActionState(cancelMyRequest, initialFormState);

  if (view.kind === 'pending') {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning" mark="…" label={t.pending} />
          <form
            action={canAction}
            onSubmit={(ev) => {
              if (!window.confirm(t.cancelConfirm)) ev.preventDefault();
            }}
          >
            <input type="hidden" name="requestId" value={view.requestId} />
            <button type="submit" disabled={canPending} className={`${ui.btnSecondary} h-10`}>
              {canPending ? t.cancelling : t.cancel}
            </button>
          </form>
        </div>
        {req.ok ? <FormMessage state={req} /> : null}
        {can.ok ? null : <FormMessage state={can} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {view.kind === 'rejected' ? (
        <div className="text-sm text-muted-foreground">
          <p>{t.rejected(view.reason)}</p>
          <p>{t.again}</p>
        </div>
      ) : null}
      <details>
        <summary className={`${ui.btnPrimary} h-11 cursor-pointer list-none`}>{t.request}</summary>
        <form action={reqAction} className="mt-3 flex flex-col gap-2">
          <input type="hidden" name="classId" value={classId} />
          <label className={ui.label}>
            {t.note}
            <textarea
              name="note"
              rows={2}
              maxLength={MAX_REASON_LENGTH}
              placeholder={t.notePlaceholder}
              defaultValue={req.values?.note ?? ''}
              className={`${ui.input} h-auto py-2.5`}
            />
          </label>
          {req.fieldErrors?.note ? (
            <p className="text-sm text-danger">{req.fieldErrors.note}</p>
          ) : null}
          <button type="submit" disabled={reqPending} className={`${ui.btnPrimary} self-start`}>
            {reqPending ? t.sending : t.send}
          </button>
        </form>
      </details>
      {req.ok ? null : <FormMessage state={req} />}
      {can.ok ? <FormMessage state={can} /> : null}
    </div>
  );
}
