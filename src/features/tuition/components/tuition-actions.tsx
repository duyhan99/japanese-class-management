'use client';

import Link from 'next/link';
import { useActionState, useId, type ReactNode } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { DateInput } from '@/components/ui/date-picker';
import { ui } from '@/components/ui/styles';
import { initialFormState, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import {
  adjustTuition,
  recordPayment,
  unwaiveTuition,
  voidPayment,
  waiveTuition,
} from '../actions';
import {
  MAX_REASON_LENGTH,
  MAX_REFERENCE_LENGTH,
  PAYMENT_METHODS,
  type TuitionStatus,
} from '../logic';

const t = vi.tuition;
type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="w-full sm:w-auto">
      <summary className={`${ui.btnSecondary} cursor-pointer list-none`}>{label}</summary>
      <div className="mt-3 sm:min-w-80">{children}</div>
    </details>
  );
}

function ReasonForm({
  action,
  hidden,
  label,
  placeholder,
  submit,
  submitting,
}: {
  action: Action;
  hidden: Record<string, string>;
  label: string;
  placeholder?: string;
  submit: string;
  submitting: string;
}) {
  const [state, run, pending] = useActionState(action, initialFormState);
  const uid = useId();
  return (
    <form action={run} noValidate className="flex flex-col gap-2">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Field idPrefix={uid} name="reason" label={label} error={state.fieldErrors?.reason}>
        {(a) => (
          <input
            {...a}
            maxLength={MAX_REASON_LENGTH}
            autoComplete="off"
            placeholder={placeholder}
            defaultValue={state.values?.reason ?? ''}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? submitting : submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

function PayForm({
  tuitionId,
  amount,
  today,
}: {
  tuitionId: string;
  amount: string;
  today: string;
}) {
  const [state, run, pending] = useActionState(recordPayment, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string, d = '') => state.values?.[k] ?? d;
  return (
    <form action={run} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="tuitionId" value={tuitionId} />
      <p className="text-sm font-semibold">{t.pay.amount(amount)}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field idPrefix={uid} name="paidOn" label={t.pay.paidOn} error={err.paidOn}>
          {(a) => (
            <DateInput
              {...a}
              max={today}
              defaultValue={val('paidOn', today)}
              className={ui.input}
            />
          )}
        </Field>
        <Field idPrefix={uid} name="method" label={t.pay.method} error={err.method}>
          {(a) => (
            <select {...a} defaultValue={val('method', 'bank_transfer')} className={ui.input}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t.method[m]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Field idPrefix={uid} name="reference" label={t.pay.reference} error={err.reference}>
        {(a) => (
          <input
            {...a}
            maxLength={MAX_REFERENCE_LENGTH}
            autoComplete="off"
            defaultValue={val('reference')}
            className={ui.input}
          />
        )}
      </Field>
      <Field idPrefix={uid} name="note" label={t.pay.note} error={err.note}>
        {(a) => (
          <input
            {...a}
            maxLength={MAX_REASON_LENGTH}
            autoComplete="off"
            defaultValue={val('note')}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? t.pay.submitting : t.pay.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

function AdjustForm({
  tuitionId,
  billingMonth,
  amountDigits,
  dueDate,
}: {
  tuitionId: string;
  billingMonth: string;
  amountDigits: string;
  dueDate: string | null;
}) {
  const [state, run, pending] = useActionState(adjustTuition, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string, d = '') => state.values?.[k] ?? d;
  return (
    <form action={run} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="tuitionId" value={tuitionId} />
      <input type="hidden" name="billingMonth" value={billingMonth} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field idPrefix={uid} name="amount" label={t.adjust.amount} error={err.amount}>
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              autoComplete="off"
              defaultValue={val('amount', amountDigits)}
              className={ui.input}
            />
          )}
        </Field>
        <Field
          idPrefix={uid}
          name="dueDate"
          label={t.adjust.dueDate}
          hint={t.adjust.dueHint}
          error={err.dueDate}
        >
          {(a) => (
            <DateInput
              {...a}
              min={billingMonth}
              defaultValue={val('dueDate', dueDate ?? '')}
              className={ui.input}
            />
          )}
        </Field>
      </div>
      <Field idPrefix={uid} name="reason" label={t.adjust.reason} error={err.reason}>
        {(a) => (
          <input
            {...a}
            maxLength={MAX_REASON_LENGTH}
            autoComplete="off"
            placeholder={t.adjust.placeholder}
            defaultValue={val('reason')}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? t.adjust.submitting : t.adjust.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/** What the teacher can do with one record, by its status (OD-38, AC7.5). */
export function TuitionActions({
  tuitionId,
  billingMonth,
  status,
  amount,
  amountDigits,
  dueDate,
  paymentId,
  today,
  hasBank = false,
}: {
  tuitionId: string;
  billingMonth: string;
  status: TuitionStatus;
  amount: string;
  amountDigits: string;
  dueDate: string | null;
  paymentId: string | null;
  today: string;
  /** OD-41: a bank account is set, so unpaid records get a "Mã QR" link. */
  hasBank?: boolean;
}) {
  if (status === 'waived') {
    return (
      <div className="flex flex-wrap gap-2">
        <Panel key="t.waive.undo" label={t.waive.undo}>
          <ReasonForm
            action={unwaiveTuition}
            hidden={{ tuitionId }}
            label={t.waive.reason}
            submit={t.waive.submit}
            submitting={t.waive.submitting}
          />
        </Panel>
      </div>
    );
  }
  if (paymentId) {
    return (
      <div className="flex flex-wrap gap-2">
        <Panel key="t.void.open" label={t.void.open}>
          <ReasonForm
            action={voidPayment}
            hidden={{ paymentId }}
            label={t.void.reason}
            placeholder={t.void.placeholder}
            submit={t.void.submit}
            submitting={t.void.submitting}
          />
        </Panel>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-start gap-2">
      {hasBank && amountDigits !== '0' ? (
        <Link href={`/t/tuition/qr?id=${tuitionId}`} className={ui.btnSoft}>
          {t.qr.button}
        </Link>
      ) : null}
      {amountDigits !== '0' ? (
        <Panel key="t.pay.open" label={t.pay.open}>
          <PayForm tuitionId={tuitionId} amount={amount} today={today} />
        </Panel>
      ) : null}
      <Panel key="t.adjust.open" label={t.adjust.open}>
        <AdjustForm
          tuitionId={tuitionId}
          billingMonth={billingMonth}
          amountDigits={amountDigits}
          dueDate={dueDate}
        />
      </Panel>
      <Panel key="t.waive.open" label={t.waive.open}>
        <ReasonForm
          action={waiveTuition}
          hidden={{ tuitionId }}
          label={t.waive.reason}
          submit={t.waive.submit}
          submitting={t.waive.submitting}
        />
      </Panel>
    </div>
  );
}
