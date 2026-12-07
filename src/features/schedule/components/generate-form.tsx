'use client';

import { useActionState, useId } from 'react';

import { Badge } from '@/components/shared/badge';
import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { generateSessions, type GenerateState } from '../actions';
import { countResults } from '../logic';

const t = vi.schedule.generate;
const initial: GenerateState = { ok: false, message: null };

/** Preview first (dry run in the database), then create (BR-SCH-07, AC5.1). */
export function GenerateForm({
  classId,
  defaultFrom,
  defaultTo,
}: {
  classId: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const [state, action, pending] = useActionState(generateSessions, initial);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const preview = state.preview;
  const counts = preview ? countResults(preview.rows) : null;
  return (
    <div className="flex flex-col gap-3">
      <form action={action} noValidate className="flex flex-col gap-3">
        <input type="hidden" name="classId" value={classId} />
        <input type="hidden" name="mode" value="preview" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field idPrefix={uid} name="from" label={t.from} error={err.from}>
            {(a) => (
              <input
                {...a}
                type="date"
                defaultValue={state.values?.from ?? defaultFrom}
                className={ui.input}
              />
            )}
          </Field>
          <Field idPrefix={uid} name="to" label={t.to} error={err.to}>
            {(a) => (
              <input
                {...a}
                type="date"
                defaultValue={state.values?.to ?? defaultTo}
                className={ui.input}
              />
            )}
          </Field>
        </div>
        <button type="submit" disabled={pending} className={`${ui.btnSecondary} self-start`}>
          {pending ? t.previewing : t.preview}
        </button>
      </form>
      <FormMessage state={state} />
      {preview && preview.rows.length ? (
        <>
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-control border border-border px-3">
            {preview.rows.map((r) => (
              <li
                key={`${r.date}-${r.time}`}
                className="flex flex-wrap items-center gap-2 py-2 text-sm"
              >
                <span className="flex-1">
                  {r.date} · {r.time}
                </span>
                {r.result === 'created' ? (
                  <Badge tone="success" mark="+" label={t.result.created} />
                ) : r.result === 'exists' ? (
                  <Badge tone="neutral" mark="=" label={t.result.exists} />
                ) : (
                  <Badge tone="warning" mark="!" label={t.result.conflict} />
                )}
              </li>
            ))}
          </ul>
          {counts && counts.created > 0 ? (
            <form action={action}>
              <input type="hidden" name="classId" value={classId} />
              <input type="hidden" name="mode" value="create" />
              <input type="hidden" name="from" value={preview.from} />
              <input type="hidden" name="to" value={preview.to} />
              <button type="submit" disabled={pending} className={ui.btnPrimary}>
                {pending ? t.creating : t.create(counts.created)}
              </button>
            </form>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
