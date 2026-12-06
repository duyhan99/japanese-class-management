'use client';

import { useActionState } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { setStudentRecordActive, type StudentActionState } from '../actions';

const initial: StudentActionState = { ok: false, message: null };

/** Stop / resume a student who has no login (OD-25). Logins use lock/unlock instead. */
export function RecordStatusForm({ studentId, active }: { studentId: string; active: boolean }) {
  const [state, action, pending] = useActionState(setStudentRecordActive, initial);
  const r = vi.students.record;
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-muted-foreground">{active ? r.activeNote : r.inactiveNote}</p>
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      <button
        type="submit"
        disabled={pending}
        className={`${active ? ui.btnDanger : ui.btnSecondary} self-start`}
      >
        {active ? r.deactivate : r.reactivate}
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
