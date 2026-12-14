'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/shared/icon';
import { monthWeeks, shiftMonth } from '@/lib/calendar-grid';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatLocalDate,
  isLocalTimeString,
  parseLocalDate,
  todayLocalDate,
  weekdayVi,
  type LocalDate,
} from '@/lib/time';

import { ui } from './styles';

/**
 * Date and time pickers that replace the browsers' native ones (12-Dec-2026,
 * owner request): a bottom sheet on phones, a small centred card elsewhere,
 * on a native <dialog> (focus trap, Esc, inert page) like `Dialog`.
 *
 * Drop-in for `<input type="date|time">`: the same `id`, `name`, `aria-*`,
 * `defaultValue`, `min`/`max` and a hidden input that submits `yyyy-MM-dd` /
 * `HH:mm` (or an empty string), so server actions and forms do not change.
 */

const EXIT_FALLBACK_MS = 300;

type A11y = {
  id?: string;
  name: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  className?: string;
  disabled?: boolean;
};

const SheetContext = createContext<{ close: () => void }>({ close: () => {} });

/** Native <dialog> panel in the top layer, portalled to <body> (never inside a form). */
function PickerSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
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

  if (typeof document === 'undefined') return null;
  return createPortal(
    <SheetContext.Provider value={{ close: requestClose }}>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="sheet"
        onCancel={(ev) => {
          // React bubbles `cancel` through portals: keep the dialog this sheet sits in open.
          ev.stopPropagation();
          ev.preventDefault();
          requestClose();
        }}
        onPointerDown={(ev) => {
          downOnBackdrop.current = ev.target === ev.currentTarget;
        }}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget && downOnBackdrop.current) requestClose();
        }}
      >
        <div className="px-5 pt-3 pb-5">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden />
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
          {children}
        </div>
      </dialog>
    </SheetContext.Provider>,
    document.body,
  );
}

/** Keeps `value` in sync with `defaultValue` and restores it when the form resets. */
function usePickerValue(defaultValue: string) {
  const [value, setValue] = useState(defaultValue);
  const [seen, setSeen] = useState(defaultValue);
  if (defaultValue !== seen) {
    setSeen(defaultValue);
    setValue(defaultValue);
  }
  const hidden = useRef<HTMLInputElement>(null);
  const resetTo = useRef(defaultValue);
  useEffect(() => {
    resetTo.current = defaultValue;
  });
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const onReset = () => setValue(resetTo.current);
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, []);
  return { value, setValue, hidden };
}

const triggerClass = (extra: string | undefined, empty: boolean) =>
  `${ui.input} inline-flex cursor-pointer items-center justify-between gap-2 text-left disabled:opacity-60 ${
    empty ? 'text-muted-foreground' : ''
  } ${extra ?? ''}`;

/* ------------------------------------------------------------------ date */

const pad = (n: number) => String(n).padStart(2, '0');

const outside = (d: LocalDate, min?: string, max?: string) =>
  Boolean((min && d < min) || (max && d > max));

/** The same day of the neighbouring month (clamped to its last day). */
function sameDayInMonth(from: LocalDate, direction: -1 | 1): LocalDate {
  const first = shiftMonth(from, direction);
  const last = Number(addLocalDays(shiftMonth(first, 1), -1).slice(8));
  return `${first.slice(0, 8)}${pad(Math.min(Number(from.slice(8)), last))}`;
}

function DatePanel({
  value,
  min,
  max,
  canClear,
  onPick,
  onClear,
}: {
  value: string;
  min?: string;
  max?: string;
  canClear: boolean;
  onPick: (d: LocalDate) => void;
  onClear: () => void;
}) {
  const { close: onDone } = useContext(SheetContext);
  const p = vi.picker;
  const today = useMemo(() => todayLocalDate(), []);
  const [view, setView] = useState<LocalDate>(() => {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
    return `${start.slice(0, 7)}-01`;
  });
  const [focus, setFocus] = useState<LocalDate | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const weeks = useMemo(() => monthWeeks(view), [view]);
  const { year, month } = parseLocalDate(view);
  const inView = (d: string) => d.startsWith(view.slice(0, 7));
  const tabDate =
    focus && inView(focus) ? focus : inView(value) ? value : inView(today) ? today : view;

  // After a keyboard move, put the focus on the new day once it is rendered.
  useEffect(() => {
    if (focus) grid.current?.querySelector<HTMLElement>(`[data-date="${focus}"]`)?.focus();
  }, [focus, view]);

  const move = (to: LocalDate) => {
    if (outside(to, min, max)) return;
    setView(`${to.slice(0, 7)}-01`);
    setFocus(to);
  };
  const onKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    const from = (ev.target as HTMLElement).dataset.date;
    if (!from) return;
    const jump: Record<string, LocalDate> = {
      ArrowLeft: addLocalDays(from, -1),
      ArrowRight: addLocalDays(from, 1),
      ArrowUp: addLocalDays(from, -7),
      ArrowDown: addLocalDays(from, 7),
      PageUp: sameDayInMonth(from, -1),
      PageDown: sameDayInMonth(from, 1),
    };
    const to = jump[ev.key];
    if (!to) return;
    ev.preventDefault();
    move(to);
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={p.prevMonth}
          onClick={() => setView(shiftMonth(view, -1))}
          className={`${ui.btnIcon} rounded-full`}
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <p aria-live="polite" className="text-lg font-bold">
          {p.monthTitle(month, year)}
        </p>
        <button
          type="button"
          aria-label={p.nextMonth}
          onClick={() => setView(shiftMonth(view, 1))}
          className={`${ui.btnIcon} rounded-full`}
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 pb-1" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <span key={d} className="py-1 text-center text-xs font-medium text-muted-foreground">
            {vi.schedule.weekdaysShort[d]}
          </span>
        ))}
      </div>
      <div ref={grid} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-y-1">
        {weeks.flat().map((d, i) => {
          const selected = d === value;
          const isToday = d === today;
          const off = outside(d, min, max);
          const weekend = i % 7 >= 5;
          return (
            <button
              key={d}
              type="button"
              data-date={d}
              data-autofocus={d === tabDate ? '' : undefined}
              tabIndex={d === tabDate ? 0 : -1}
              disabled={off}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={p.dayLabel(weekdayVi(d), formatLocalDate(d))}
              onClick={() => {
                onPick(d);
                if (!inView(d)) setView(`${d.slice(0, 7)}-01`);
              }}
              className={`relative flex h-12 min-w-0 flex-col items-center justify-center rounded-xl text-[15px] leading-none font-semibold transition-colors duration-150 disabled:opacity-30 ${
                selected
                  ? 'bg-primary text-primary-foreground shadow-btn'
                  : `hover:bg-brand-soft ${
                      isToday ? 'border border-input shadow-soft-sm' : 'border border-transparent'
                    } ${
                      !inView(d)
                        ? 'text-muted-foreground/50'
                        : weekend
                          ? 'text-muted-foreground'
                          : 'text-foreground'
                    }`
              }`}
            >
              {Number(d.slice(8))}
              {isToday ? (
                <span
                  className={`mt-0.5 text-xs leading-none font-bold whitespace-nowrap ${selected ? '' : 'text-primary'}`}
                >
                  {p.today}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex gap-2">
        {canClear && value ? (
          <button type="button" onClick={onClear} className={ui.btnSecondary}>
            {p.clear}
          </button>
        ) : null}
        <button type="button" onClick={onDone} className={`${ui.btnPrimary} flex-1`}>
          {p.done}
        </button>
      </div>
    </>
  );
}

export function DateInput({
  defaultValue = '',
  min,
  max,
  required,
  ...a
}: A11y & { defaultValue?: string; min?: string; max?: string; required?: boolean }) {
  const { value, setValue, hidden } = usePickerValue(defaultValue);
  const [open, setOpen] = useState(false);
  const { name, className, disabled, ...aria } = a;
  return (
    <>
      <input ref={hidden} type="hidden" name={name} value={value} />
      <button
        type="button"
        {...aria}
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={triggerClass(className, !value)}
      >
        <span>{value ? formatLocalDate(value) : vi.picker.pickDate}</span>
        <Icon name="calendar" size={18} />
      </button>
      {open ? (
        <PickerSheet title={vi.picker.dateTitle} onClose={() => setOpen(false)}>
          <DatePanel
            value={value}
            min={min}
            max={max}
            canClear={!required}
            onPick={setValue}
            onClear={() => setValue('')}
          />
        </PickerSheet>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ time */

function TimePanel({
  value,
  step,
  canClear,
  onChange,
  onClear,
}: {
  value: string;
  step: number;
  canClear: boolean;
  onChange: (t: string) => void;
  onClear: () => void;
}) {
  const { close: onDone } = useContext(SheetContext);
  const p = vi.picker;
  const valid = isLocalTimeString(value);
  const [h, setH] = useState<string | null>(valid ? value.slice(0, 2) : null);
  const [m, setM] = useState<string | null>(valid ? value.slice(3, 5) : null);
  const minutes = useMemo(() => {
    const list = Array.from({ length: Math.ceil(60 / step) }, (_, i) => pad(i * step));
    if (m && !list.includes(m)) list.push(m);
    return list.sort();
  }, [step, m]);

  const pickHour = (next: string) => {
    const minute = m ?? '00';
    setH(next);
    setM(minute);
    onChange(`${next}:${minute}`);
  };
  const pickMinute = (next: string) => {
    if (!h) return;
    setM(next);
    onChange(`${h}:${next}`);
  };
  const chip = (selected: boolean) =>
    `flex h-11 min-w-0 items-center justify-center rounded-xl text-[15px] font-semibold transition-colors duration-150 disabled:opacity-30 ${
      selected
        ? 'bg-primary text-primary-foreground shadow-btn'
        : 'border border-transparent text-foreground hover:bg-brand-soft'
    }`;

  return (
    <>
      <p className="mb-1 text-sm font-semibold text-muted-foreground">{p.hour}</p>
      <div className="grid grid-cols-6 gap-1" role="group" aria-label={p.hour}>
        {Array.from({ length: 24 }, (_, i) => pad(i)).map((x, i) => (
          <button
            key={x}
            type="button"
            data-autofocus={x === (h ?? '08') ? '' : undefined}
            aria-pressed={x === h}
            tabIndex={i === 0 && !h ? 0 : undefined}
            onClick={() => pickHour(x)}
            className={chip(x === h)}
          >
            {x}
          </button>
        ))}
      </div>
      <p className="mt-3 mb-1 text-sm font-semibold text-muted-foreground">{p.minute}</p>
      <div className="grid grid-cols-6 gap-1" role="group" aria-label={p.minute}>
        {minutes.map((x) => (
          <button
            key={x}
            type="button"
            disabled={!h}
            aria-pressed={x === m}
            onClick={() => pickMinute(x)}
            className={chip(x === m)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        {canClear && value ? (
          <button
            type="button"
            onClick={() => {
              setH(null);
              setM(null);
              onClear();
            }}
            className={ui.btnSecondary}
          >
            {p.clear}
          </button>
        ) : null}
        <button type="button" onClick={onDone} className={`${ui.btnPrimary} flex-1`}>
          {p.done}
        </button>
      </div>
    </>
  );
}

export function TimeInput({
  defaultValue = '',
  step = 300,
  required,
  ...a
}: A11y & {
  defaultValue?: string;
  /** seconds, like <input step>; 300 = every 5 minutes */ step?: number;
  required?: boolean;
}) {
  const { value, setValue, hidden } = usePickerValue(defaultValue);
  const [open, setOpen] = useState(false);
  const { name, className, disabled, ...aria } = a;
  return (
    <>
      <input ref={hidden} type="hidden" name={name} value={value} />
      <button
        type="button"
        {...aria}
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={triggerClass(className, !value)}
      >
        <span>{value || vi.picker.pickTime}</span>
        <Icon name="clock" size={18} />
      </button>
      {open ? (
        <PickerSheet title={vi.picker.timeTitle} onClose={() => setOpen(false)}>
          <TimePanel
            value={value}
            step={Math.max(1, Math.round(step / 60))}
            canClear={!required}
            onChange={setValue}
            onClear={() => setValue('')}
          />
        </PickerSheet>
      ) : null}
    </>
  );
}
