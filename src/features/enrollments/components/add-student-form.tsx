'use client';

import { useActionState } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { enrollStudent } from '../actions';

const t = vi.enrollments.add;

/**
 * Teacher adds a student directly (OD-22). When the class is full the action
 * answers with confirm = '1' and the teacher can go over capacity (OD-07).
 */
export function AddStudentForm({
  classId,
  options,
  full,
}: {
  classId: string;
  options: { id: string; fullName: string }[];
  full: boolean;
}) {
  const [state, action, pending] = useActionState(enrollStudent, initialFormState);
  const needsConfirm = state.values?.confirm === '1';
  const chosen = state.values?.studentId ?? '';

  if (options.length === 0) return <p className="text-sm text-muted-foreground">{t.none}</p>;

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <form action={action} className="flex flex-col gap-3">
        <h3 className="font-bold">{t.heading}</h3>
        <input type="hidden" name="classId" value={classId} />
        <Field
          name="studentId"
          label={t.student}
          hint={t.hint}
          error={state.fieldErrors?.studentId}
        >
          {(a) => (
            <select {...a} defaultValue={chosen} className={ui.input}>
              <option value="">{t.placeholder}</option>
              {options.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
          )}
        </Field>
        {full ? <p className="text-sm text-warning">{t.fullWarning}</p> : null}
        <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
          {pending ? t.submitting : t.submit}
        </button>
      </form>
      <FormMessage state={state} />
      {needsConfirm && chosen ? (
        <form action={action}>
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="studentId" value={chosen} />
          <input type="hidden" name="allowOver" value="1" />
          <button type="submit" disabled={pending} className={ui.btnSecondary}>
            {t.overCapacity}
          </button>
        </form>
      ) : null}
    </div>
  );
}
