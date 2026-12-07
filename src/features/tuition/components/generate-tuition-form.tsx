'use client';

import { useActionState, useId } from 'react';

import { Badge } from '@/components/shared/badge';
import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { generateTuition, type GenerateState } from '../actions';

const t = vi.tuition.generate;
const initial: GenerateState = { ok: false, message: null };

/** OD-02: preview the month's tuition (dry run in the database), then create it. */
export function GenerateTuitionForm({
  month,
  classes,
}: {
  month: string;
  classes: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(generateTuition, initial);
  const uid = useId();
  const preview = state.preview && state.preview.month === month ? state.preview : null;
  const toCreate = preview ? preview.rows.filter((r) => r.result === 'created').length : 0;
  return (
    <div className="flex flex-col gap-3">
      <form action={action} noValidate className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="month" value={month} />
        <input type="hidden" name="mode" value="preview" />
        <div className="min-w-56 flex-1">
          <Field idPrefix={uid} name="classId" label={t.class}>
            {(a) => (
              <select {...a} defaultValue={state.values?.classId ?? ''} className={ui.input}>
                <option value="">{t.allClasses}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <button type="submit" disabled={pending} className={ui.btnSecondary}>
          {pending ? t.previewing : t.preview}
        </button>
      </form>
      <FormMessage state={state} />
      {preview && preview.rows.length ? (
        <>
          <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-control border border-border px-3">
            {preview.rows.map((r) => (
              <li key={r.enrollmentId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="flex-1">
                  <span className="font-semibold">{r.student}</span> · {r.classCode}
                  {r.amount ? ` · ${r.amount}` : ''}
                  {r.note ? ` · ${r.note}` : ''}
                </span>
                {r.result === 'created' ? (
                  <Badge tone="success" mark="+" label={t.result.created} />
                ) : r.result === 'exists' ? (
                  <Badge tone="neutral" mark="=" label={t.result.exists} />
                ) : (
                  <Badge tone="warning" mark="!" label={t.result.no_fee} />
                )}
              </li>
            ))}
          </ul>
          {toCreate > 0 ? (
            <form action={action}>
              <input type="hidden" name="month" value={preview.month} />
              <input type="hidden" name="classId" value={preview.classId} />
              <input type="hidden" name="mode" value="create" />
              <button type="submit" disabled={pending} className={ui.btnPrimary}>
                {pending ? t.creating : t.create(toCreate)}
              </button>
            </form>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
