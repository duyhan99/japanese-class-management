'use client';

import { useActionState, useId } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { eraseStudentData, type StudentActionState } from '../actions';

const initial: StudentActionState = { ok: false, message: null };

/** OD-19: erase a stopped student's personal data, after an explicit confirmation. */
export function EraseForm({ studentId, stopped }: { studentId: string; stopped: boolean }) {
  const [state, action, pending] = useActionState(eraseStudentData, initial);
  const id = useId();
  const t = vi.students.erase;
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-muted-foreground">{t.intro}</p>
      {stopped ? (
        <>
          <input type="hidden" name="studentId" value={studentId} />
          <label htmlFor={`${id}-confirm`} className="flex items-center gap-2">
            <input id={`${id}-confirm`} type="checkbox" name="confirm" className="size-5" />
            {t.confirm}
          </label>
          <button
            type="submit"
            disabled={pending}
            className={`${ui.btnSecondary} self-start text-danger`}
          >
            {t.submit}
          </button>
        </>
      ) : (
        <p>{t.needsStop}</p>
      )}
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
