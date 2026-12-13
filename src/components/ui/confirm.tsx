'use client';

import { useRef, useState, type ComponentProps } from 'react';

import { vi } from '@/lib/i18n/vi';

import { Dialog } from './dialog';
import { ui } from './styles';

type Tone = 'danger' | 'neutral';

/**
 * A <form> that asks first (12-Dec-2026, owner request: no browser `confirm()`
 * boxes). With a `message`, submitting opens a confirmation dialog; "Đồng ý"
 * then submits the form again, as the same button (so `name`/`value` of the
 * pressed submit button survive). Without a `message` it is a plain form.
 * `tone="danger"` (default) paints the confirm button red; use `neutral` for
 * actions that are not destructive.
 */
export function ConfirmForm({
  message,
  tone = 'danger',
  confirmLabel,
  title,
  onSubmit,
  children,
  ...form
}: Omit<ComponentProps<'form'>, 'title'> & {
  message?: string;
  tone?: Tone;
  confirmLabel?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const target = useRef<{ form: HTMLFormElement; submitter: HTMLElement | null } | null>(null);
  const confirmed = useRef(false);
  const c = vi.confirmDialog;

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = (ev) => {
    onSubmit?.(ev);
    if (ev.defaultPrevented || !message || confirmed.current) return;
    ev.preventDefault();
    target.current = {
      form: ev.currentTarget,
      submitter: ev.nativeEvent.submitter,
    };
    setOpen(true);
  };

  const proceed = () => {
    const t = target.current;
    target.current = null;
    setOpen(false);
    if (!t) return;
    // The submit event fires synchronously inside requestSubmit; reset right
    // after so a blocked (invalid) submit cannot skip the next confirmation.
    confirmed.current = true;
    try {
      const s = t.submitter;
      t.form.requestSubmit(
        s instanceof HTMLButtonElement || s instanceof HTMLInputElement ? s : undefined,
      );
    } finally {
      confirmed.current = false;
    }
  };

  return (
    <>
      <form {...form} onSubmit={handleSubmit}>
        {children}
      </form>
      {open && message ? (
        <Dialog title={title ?? c.title} onClose={() => setOpen(false)}>
          <p className="text-[15px] leading-relaxed">{message}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              data-autofocus
              className={ui.btnSecondary}
              onClick={() => setOpen(false)}
            >
              {c.cancel}
            </button>
            <button
              type="button"
              className={tone === 'danger' ? ui.btnDangerSolid : ui.btnPrimary}
              onClick={proceed}
            >
              {confirmLabel ?? c.ok}
            </button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
