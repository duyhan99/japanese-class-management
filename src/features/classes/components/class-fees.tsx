'use client';

import { useActionState } from 'react';

import { Badge } from '@/components/shared/badge';
import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { addClassFee, deleteClassFee } from '../actions';

const t = vi.classes.fees;

/** Display-ready fee row (formatted on the server). */
export type FeeRowView = {
  id: string;
  amount: string;
  from: string;
  note: string | null;
  kind: 'current' | 'upcoming' | 'past';
};

function DeleteFee({ feeId }: { feeId: string }) {
  const [state, action, pending] = useActionState(deleteClassFee, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(t.deleteConfirm)) ev.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="feeId" value={feeId} />
      <button type="submit" disabled={pending} className={`${ui.btnSecondary} h-9 text-danger`}>
        {t.delete}
      </button>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}

/** OD-36: shown to the teacher only. Append-only; future fees can be deleted. */
export function ClassFees({
  classId,
  rows,
  today,
  readOnly,
}: {
  classId: string;
  rows: FeeRowView[];
  /** yyyy-MM-dd in the business time zone, default for the date input. */
  today: string;
  readOnly: boolean;
}) {
  const [state, action, pending] = useActionState(addClassFee, initialFormState);
  const err = state.fieldErrors ?? {};
  const val = (k: string, fallback = '') => state.values?.[k] ?? fallback;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{t.intro}</p>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t.perMonth(r.amount)}</span>
                <span className="block text-sm text-muted-foreground">
                  {[t.from(r.from), r.note].filter(Boolean).join(' · ')}
                </span>
              </span>
              {r.kind === 'current' ? (
                <Badge tone="success" mark="✓" label={t.current} />
              ) : r.kind === 'upcoming' ? (
                <Badge tone="brand" mark="→" label={t.upcoming} />
              ) : (
                <Badge tone="neutral" mark="·" label={t.past} />
              )}
              {r.kind === 'upcoming' && !readOnly ? <DeleteFee feeId={r.id} /> : null}
            </li>
          ))}
        </ul>
      )}

      {readOnly ? (
        <p className="text-sm text-muted-foreground">{t.readOnly}</p>
      ) : (
        <form
          action={action}
          noValidate
          className="flex flex-col gap-4 border-t border-border pt-4"
        >
          <h3 className="font-bold">{t.add}</h3>
          <input type="hidden" name="classId" value={classId} />
          <div className="grid gap-4 md:grid-cols-2">
            <Field name="amount" label={t.amount} hint={t.amountHint} error={err.amount}>
              {(a) => (
                <input
                  {...a}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={15}
                  defaultValue={val('amount')}
                  className={ui.input}
                />
              )}
            </Field>
            <Field
              name="effectiveFrom"
              label={t.effectiveFrom}
              hint={t.effectiveHint}
              error={err.effectiveFrom}
            >
              {(a) => (
                <input
                  {...a}
                  type="date"
                  defaultValue={val('effectiveFrom', today)}
                  className={ui.input}
                />
              )}
            </Field>
          </div>
          <Field name="note" label={t.note} error={err.note}>
            {(a) => (
              <input
                {...a}
                maxLength={500}
                autoComplete="off"
                defaultValue={val('note')}
                className={ui.input}
              />
            )}
          </Field>
          <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
            {pending ? t.submitting : t.submit}
          </button>
          <FormMessage state={state} />
        </form>
      )}
    </div>
  );
}
