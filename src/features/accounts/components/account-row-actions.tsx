'use client';

import { useActionState } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { resetStudentPassword, setStudentActive, type AccountActionState } from '../actions';
import type { AccountStatusView } from '../logic';
import { TempPasswordNotice } from './temp-password-notice';

const initialState: AccountActionState = { ok: false, message: null };

export function AccountRowActions({
  profileId,
  status,
}: {
  profileId: string;
  status: AccountStatusView;
}) {
  const [resetState, resetAction, resetPending] = useActionState(
    resetStudentPassword,
    initialState,
  );
  const [activeState, activeAction, activePending] = useActionState(setStudentActive, initialState);
  const isInactive = status === 'inactive';
  const feedback = activeState.message && !resetState.tempPassword ? activeState : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {!isInactive ? (
          <form action={resetAction}>
            <input type="hidden" name="profileId" value={profileId} />
            <button type="submit" disabled={resetPending} className={ui.btnSecondary}>
              {vi.accounts.actions.resetPassword}
            </button>
          </form>
        ) : null}
        <form action={activeAction}>
          <input type="hidden" name="profileId" value={profileId} />
          <input type="hidden" name="active" value={isInactive ? 'true' : 'false'} />
          <button
            type="submit"
            disabled={activePending}
            className={isInactive ? ui.btnSecondary : ui.btnDanger}
          >
            {isInactive ? vi.accounts.actions.reactivate : vi.accounts.actions.deactivate}
          </button>
        </form>
      </div>
      {resetState.ok && resetState.tempPassword && resetState.message ? (
        <TempPasswordNotice message={resetState.message} password={resetState.tempPassword} />
      ) : null}
      {!resetState.ok && resetState.message ? (
        <p role="alert" className={ui.alertError}>
          {resetState.message}
        </p>
      ) : null}
      {feedback ? (
        <p
          role={feedback.ok ? 'status' : 'alert'}
          className={feedback.ok ? ui.alertSuccess : ui.alertError}
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
