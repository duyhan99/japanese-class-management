'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { deleteDraftClass, setClassStatus } from '../actions';
import { canDelete, needsConfirmation, nextStatuses, type ClassStatus } from '../logic';

const lc = vi.classes.lifecycle;

function actionLabel(from: ClassStatus, to: ClassStatus): string {
  if (from === 'in_progress' && to === 'open') return lc.action.reopen;
  return lc.action[to as keyof typeof lc.action];
}

/** OD-34 lifecycle buttons; close and archive ask for confirmation first. */
export function ClassStatusForm({ classId, status }: { classId: string; status: ClassStatus }) {
  const [state, action, pending] = useActionState(setClassStatus, initialFormState);
  const [delState, delAction, delPending] = useActionState(deleteDraftClass, initialFormState);
  const next = nextStatuses(status);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">{lc.help[status]}</p>
      {next.length ? (
        <div className="flex flex-wrap gap-2">
          {next.map((to) => (
            <form
              key={to}
              action={action}
              onSubmit={(ev) => {
                if (needsConfirmation(to) && !window.confirm(lc.confirm[to])) ev.preventDefault();
              }}
            >
              <input type="hidden" name="classId" value={classId} />
              <input type="hidden" name="from" value={status} />
              <input type="hidden" name="to" value={to} />
              <button
                type="submit"
                disabled={pending}
                className={needsConfirmation(to) ? ui.btnSecondary : ui.btnPrimary}
              >
                {actionLabel(status, to)}
              </button>
            </form>
          ))}
          {canDelete(status) ? (
            <form
              action={delAction}
              onSubmit={(ev) => {
                if (!window.confirm(lc.confirm.delete)) ev.preventDefault();
              }}
            >
              <input type="hidden" name="classId" value={classId} />
              <button
                type="submit"
                disabled={pending || delPending}
                className={`${ui.btnSecondary} text-danger`}
              >
                {lc.delete}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
      <FormMessage state={state} />
      <FormMessage state={delState} />
    </div>
  );
}
