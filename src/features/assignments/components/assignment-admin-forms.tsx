'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { Icon } from '@/components/shared/icon';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { deleteAssignment, setAssignmentStatus } from '../actions';
import type { AssignmentStatus } from '../logic';

const s = vi.assignments.statusForm;
const r = vi.assignments.remove;

/** Publish (draft), close (published) or reopen (closed) an assignment. */
export function AssignmentStatusForm({
  assignmentId,
  status,
}: {
  assignmentId: string;
  status: AssignmentStatus;
}) {
  const [state, action, pending] = useActionState(setAssignmentStatus, initialFormState);
  const next = status === 'published' ? 'closed' : 'published';
  const label = status === 'draft' ? s.publish : status === 'published' ? s.close : s.reopen;
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (next === 'closed' && !window.confirm(s.closeConfirm)) ev.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-muted-foreground">{s[status]}</p>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="status" value={next} />
      <button
        type="submit"
        disabled={pending}
        className={`${next === 'published' ? ui.btnPrimary : ui.btnSecondary} self-start`}
      >
        {label}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/**
 * Delete a draft assignment (asks first). `compact` is the button on a list
 * card: no explanation, the title in the button's accessible name.
 */
export function AssignmentDeleteForm({
  assignmentId,
  compact,
}: {
  assignmentId: string;
  compact?: { title: string };
}) {
  const [state, action, pending] = useActionState(deleteAssignment, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(r.confirm)) ev.preventDefault();
      }}
      className={compact ? 'flex flex-col gap-2' : 'flex flex-col gap-3'}
    >
      {compact ? null : <p className="text-muted-foreground">{r.intro}</p>}
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={compact ? r.submitLabel(compact.title) : undefined}
        className={`${ui.btnDanger} self-start`}
      >
        {compact ? <Icon name="trash" size={18} /> : null}
        {pending ? r.deleting : r.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
