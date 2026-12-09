'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { setBankAccount } from '../actions';
import { BANKS } from '../vietqr';

const b = vi.tuition.bank;

/** OD-41: the account the tuition QR codes pay into (teacher only). */
export function BankAccountForm({
  bank,
}: {
  bank: { bin: string; account: string; holder: string } | null;
}) {
  const [state, action, pending] = useActionState(setBankAccount, initialFormState);
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: string, fallback: string) => state.values?.[k] ?? fallback;
  return (
    <div className="flex flex-col gap-3">
      <form action={action} noValidate className="flex flex-col gap-3">
        <Field idPrefix={uid} name="bin" label={b.bankLabel} error={err.bin}>
          {(a) => (
            <select {...a} defaultValue={val('bin', bank?.bin ?? '')} className={ui.input}>
              <option value="">{b.bankPlaceholder}</option>
              {BANKS.map((x) => (
                <option key={x.bin} value={x.bin}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          idPrefix={uid}
          name="account"
          label={b.account}
          hint={b.accountHint}
          error={err.account}
        >
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              autoComplete="off"
              maxLength={30}
              defaultValue={val('account', bank?.account ?? '')}
              className={ui.input}
            />
          )}
        </Field>
        <Field idPrefix={uid} name="holder" label={b.holder} hint={b.holderHint} error={err.holder}>
          {(a) => (
            <input
              {...a}
              autoComplete="off"
              maxLength={60}
              defaultValue={val('holder', bank?.holder ?? '')}
              className={`${ui.input} uppercase`}
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={ui.btnSecondary}>
            {pending ? b.saving : b.save}
          </button>
          {bank ? (
            <Link href="/t/tuition/qr" className={ui.btnSoft}>
              {b.test}
            </Link>
          ) : null}
        </div>
        <FormMessage state={state} />
      </form>
      {bank ? (
        <form
          action={action}
          onSubmit={(ev) => {
            if (!window.confirm(b.clearConfirm)) ev.preventDefault();
          }}
        >
          <input type="hidden" name="intent" value="clear" />
          <button type="submit" disabled={pending} className={ui.btnDanger}>
            {b.clear}
          </button>
        </form>
      ) : null}
    </div>
  );
}
