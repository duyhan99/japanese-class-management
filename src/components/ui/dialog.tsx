'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

import { Icon } from '@/components/shared/icon';
import { vi } from '@/lib/i18n/vi';

import { ui } from './styles';

/** Safety net if `animationend` never fires (hidden tab, interrupted animation). */
const EXIT_FALLBACK_MS = 300;

const DialogContext = createContext<{ close: () => void } | null>(null);

/** Inside a Dialog: asks it to close (with the exit animation). Null elsewhere. */
export function useDialogClose(): (() => void) | null {
  return useContext(DialogContext)?.close ?? null;
}

/**
 * Modal dialog on the native <dialog> element: the browser traps focus, handles
 * Esc and makes the page behind inert. We add the animation (globals.css
 * `.dialog`: scale 95 → 100 % + fade in, backdrop fade, shorter exit), the
 * title wiring, the return of focus and a guard against losing typed text.
 *
 * Mount it only while it should be visible; `onClose` is called after the exit
 * animation, so the parent then unmounts it (or navigates back).
 */
export function Dialog({
  title,
  onClose,
  size = 'md',
  children,
}: {
  title: string;
  onClose: () => void;
  size?: 'md' | 'lg';
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const dirty = useRef(false);
  const closing = useRef(false);
  const downOnBackdrop = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    // With a mouse, start in the first field; on touch screens do not pop the keyboard.
    if (window.matchMedia('(pointer: fine)').matches)
      el.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')?.focus();
    // A dialog that is only a question focuses its safe button first.
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      if (el.open) el.close();
      opener?.focus?.();
    };
  }, []);

  const requestClose = useCallback(() => {
    const el = ref.current;
    if (!el || closing.current) return;
    closing.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseRef.current();
      return;
    }
    el.setAttribute('data-closing', '');
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onCloseRef.current();
    };
    el.addEventListener('animationend', (ev) => {
      if (ev.target === el) finish();
    });
    window.setTimeout(finish, EXIT_FALLBACK_MS);
  }, []);

  return (
    <DialogContext.Provider value={{ close: requestClose }}>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        data-size={size}
        className="dialog"
        onCancel={(ev) => {
          // React bubbles `cancel` through nested dialogs: close only this one.
          ev.stopPropagation();
          ev.preventDefault();
          requestClose();
        }}
        onPointerDown={(ev) => {
          downOnBackdrop.current = ev.target === ev.currentTarget;
        }}
        onClick={(ev) => {
          // A click on the backdrop closes, unless text was typed (then only
          // the Close button and Esc do) or the press started inside the panel.
          if (ev.target === ev.currentTarget && downOnBackdrop.current && !dirty.current)
            requestClose();
        }}
        onInput={() => {
          dirty.current = true;
        }}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 md:px-6 md:pt-6">
          <h2 id={titleId} className="text-xl leading-snug font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label={vi.dialog.close}
            className={`${ui.btnIcon} -mt-1 -mr-1.5 border-transparent bg-transparent`}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 md:px-6 md:pb-6">{children}</div>
      </dialog>
    </DialogContext.Provider>
  );
}

/** A button that opens its children (a form, usually) in a Dialog. */
export function DialogButton({
  label,
  title,
  className,
  size,
  children,
}: {
  label: React.ReactNode;
  title: string;
  className: string;
  size?: 'md' | 'lg';
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={className}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {open ? (
        <Dialog title={title} size={size} onClose={() => setOpen(false)}>
          {children}
        </Dialog>
      ) : null}
    </>
  );
}
