'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { vi } from '@/lib/i18n/vi';

import { badgeText, type NotificationItem } from '../logic';
import { NotificationRow } from './notification-row';

const n = vi.notifications;
/** How many notifications the panel shows; the page shows the rest. */
const PANEL_SIZE = 8;

type Panel =
  { state: 'loading' } | { state: 'failed' } | { state: 'ready'; items: NotificationItem[] };

/**
 * Bell with the unread count (Phase 11, OD-42). The count is fetched in the
 * background after every navigation, so pages never wait for it. Clicking the
 * bell opens a panel with the latest notifications (reading them marks them
 * read) and a link to the full page.
 */
export function NotificationBell({
  href,
  align = 'right',
}: {
  href: '/s/notifications' | '/t/notifications';
  /** Which edge of the bell the panel lines up with on wide screens. */
  align?: 'left' | 'right';
}) {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  // The panel belongs to the page it was opened on: navigating closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>({ state: 'loading' });
  const open = openAt === pathname;
  const onList = pathname === href;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  // The panel is `fixed` and portalled to <body> (the teacher sidebar would clip it), under the bell.
  const [pos, setPos] = useState<CSSProperties>({});

  useEffect(() => {
    let alive = true;
    fetch('/api/notifications/count', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ count?: unknown }>) : { count: 0 }))
      .then((body) => {
        if (alive) setCount(typeof body.count === 'number' ? body.count : 0);
      })
      .catch(() => {
        // Offline or signed out: keep the bell without a badge.
      });
    return () => {
      alive = false;
    };
  }, [pathname]);

  // Close on a click outside the bell and its panel.
  useEffect(() => {
    if (!open) return;
    const onPointer = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target))
        setOpenAt(null);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  // Keyboard users land in the panel (it lives at the end of <body>); Esc brings them back.
  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  function load() {
    setPanel({ state: 'loading' });
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: unknown }>) : Promise.reject(r.status)))
      .then((body) => {
        const items = Array.isArray(body.items) ? (body.items as NotificationItem[]) : [];
        setPanel({ state: 'ready', items });
        setCount(0);
      })
      .catch(() => setPanel({ state: 'failed' }));
  }

  function toggle() {
    if (open) {
      setOpenAt(null);
      return;
    }
    setPos(placePanel(buttonRef.current, align));
    setOpenAt(pathname);
    load();
  }

  function close() {
    setOpenAt(null);
    buttonRef.current?.focus();
  }

  const badge = onList ? null : badgeText(count);
  return (
    <div
      ref={rootRef}
      className="relative flex-none"
      onKeyDown={(ev) => {
        if (ev.key === 'Escape' && open) {
          ev.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={n.open(badge ? count : 0)}
        onClick={toggle}
        className={`relative flex size-11 items-center justify-center rounded-full border border-border hover:bg-brand-soft ${
          open || onList ? 'bg-brand-soft text-primary' : 'bg-card text-foreground'
        }`}
      >
        <Icon name="bell" size={20} />
        {badge ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] leading-none font-bold text-white"
          >
            {badge}
          </span>
        ) : null}
      </button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              tabIndex={-1}
              id={panelId}
              role="region"
              aria-label={n.title}
              style={pos}
              className="pop fixed z-40 flex flex-col overflow-hidden outline-none rounded-card border border-border bg-card shadow-float"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <h2 className="text-base font-bold">{n.title}</h2>
                <Link
                  href={href}
                  prefetch={false}
                  onClick={() => setOpenAt(null)}
                  className="text-sm font-semibold"
                >
                  {n.seeAll}
                </Link>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-live="polite">
                {panel.state === 'loading' ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">{n.loading}</p>
                ) : panel.state === 'failed' ? (
                  <div className="flex flex-col items-center gap-2 px-3 py-6 text-center text-sm">
                    <p className="text-muted-foreground">{n.loadFailed}</p>
                    <button type="button" onClick={load} className="font-semibold text-primary">
                      {n.retry}
                    </button>
                  </div>
                ) : panel.items.length === 0 ? (
                  <EmptyState compact text={n.empty} />
                ) : (
                  <ul className="flex flex-col divide-y divide-border">
                    {panel.items.slice(0, PANEL_SIZE).map((item) => (
                      <li key={item.id}>
                        <NotificationRow item={item} onNavigate={() => setOpenAt(null)} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {panel.state === 'ready' && panel.items.length > PANEL_SIZE ? (
                <Link
                  href={href}
                  prefetch={false}
                  onClick={() => setOpenAt(null)}
                  className="border-t border-border px-4 py-3 text-center text-sm font-semibold no-underline hover:bg-background"
                >
                  {n.more(panel.items.length - PANEL_SIZE)}
                </Link>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Where the fixed panel goes: full width under the bell on phones, else one edge on the bell's. */
function placePanel(button: HTMLElement | null, align: 'left' | 'right'): CSSProperties {
  const margin = 16;
  const width = 384;
  const vw = window.innerWidth;
  const r = button?.getBoundingClientRect();
  const top = (r?.bottom ?? 64) + 8;
  const maxHeight = `min(32rem, calc(100dvh - ${Math.round(top) + margin}px))`;
  if (!r || vw < 768) return { top, left: margin, right: margin, maxHeight };
  const left = align === 'left' ? r.left : r.right - width;
  return {
    ['--pop-origin' as string]: align === 'left' ? 'top left' : 'top right',
    top,
    left: Math.max(margin, Math.min(left, vw - width - margin)),
    width,
    maxHeight,
  };
}
