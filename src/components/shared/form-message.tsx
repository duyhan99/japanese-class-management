'use client';

import { useEffect } from 'react';

import { useDialogClose } from '@/components/ui/dialog';
import { ui } from '@/components/ui/styles';

/** A saved form inside a dialog closes itself after the message was readable. */
const CLOSE_AFTER_MS = 1200;

/**
 * Success (status) or error (alert) message under a form. A success message
 * starts with a check mark that draws itself (globals.css `.anim-draw`).
 */
export function FormMessage({ state }: { state: { ok: boolean; message: string | null } }) {
  const closeDialog = useDialogClose();
  const saved = state.ok && state.message !== null;
  useEffect(() => {
    if (!saved || !closeDialog) return;
    const t = window.setTimeout(closeDialog, CLOSE_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [saved, closeDialog, state]);
  if (!state.message) return null;
  if (!state.ok) {
    return (
      <p role="alert" className={ui.alertError}>
        {state.message}
      </p>
    );
  }
  return (
    <p role="status" className={`${ui.alertSuccess} flex items-start gap-2`}>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="mt-0.5 flex-none"
      >
        <path d="M5 12.5l4.5 4.5L19 7" pathLength={1} className="anim-draw" />
      </svg>
      <span>{state.message}</span>
    </p>
  );
}
