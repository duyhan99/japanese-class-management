'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { signOut } from '@/features/auth/actions';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { vi } from '@/lib/i18n/vi';
import { applyTheme, parseTheme, type Theme } from '@/lib/theme';

import { Avatar } from './avatar';
import { Icon } from './icon';

const MENU_WIDTH = 240;
const MARGIN = 12;

type Placement = 'top-start' | 'bottom-end';

const itemClass =
  'flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] font-medium text-foreground no-underline hover:bg-brand-soft focus-visible:bg-brand-soft';

/**
 * The avatar is the account button: its menu holds the account page, the
 * password change and sign-out. The menu is `fixed` and portalled to <body>
 * (the teacher sidebar scrolls and would clip it), like the notification panel.
 */
export function AccountMenu({
  name,
  role,
  avatarSrc,
  accountHref,
  placement,
  variant,
}: {
  name: string;
  role?: string;
  avatarSrc: string | null;
  accountHref: '/s/account' | '/t/account';
  /** top-start: opens above, left edge on the button (sidebar bottom). bottom-end: opens below. */
  placement: Placement;
  /** avatar: just the picture; row: picture, name and role (sidebar). */
  variant: 'avatar' | 'row';
}) {
  const pathname = usePathname();
  // The menu belongs to the page it was opened on: navigating closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const [pos, setPos] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  function close(refocus = false) {
    setOpenAt(null);
    if (refocus) buttonRef.current?.focus();
  }

  // Click outside, scroll or resize: close (a fixed menu would drift from its button).
  useEffect(() => {
    if (!open) return;
    const onPointer = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target))
        setOpenAt(null);
    };
    const onAway = () => setOpenAt(null);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', onAway);
    window.addEventListener('scroll', onAway, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('resize', onAway);
      window.removeEventListener('scroll', onAway, true);
    };
  }, [open]);

  // Keyboard users land on the first item.
  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [open]);

  function toggle() {
    if (open) {
      close();
      return;
    }
    setPos(place(buttonRef.current, placement));
    setOpenAt(pathname);
  }

  function onMenuKey(ev: React.KeyboardEvent) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close(true);
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      items[(at + 1) % items.length]?.focus();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      items[(at - 1 + items.length) % items.length]?.focus();
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      items[0]?.focus();
    } else if (ev.key === 'End') {
      ev.preventDefault();
      items[items.length - 1]?.focus();
    } else if (ev.key === 'Tab') {
      setOpenAt(null);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={vi.accountMenu.open(name)}
        onClick={toggle}
        className={
          variant === 'row'
            ? `flex min-h-12 w-full items-center gap-2.5 rounded-row p-1.5 text-left hover:bg-background ${open ? 'bg-background' : ''}`
            : 'flex-none rounded-full'
        }
      >
        <Avatar name={name} src={avatarSrc} size={variant === 'row' ? 'sm' : 'md'} />
        {variant === 'row' ? (
          <>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-sm font-bold">{name}</span>
              {role ? <span className="text-xs text-muted-foreground">{role}</span> : null}
            </span>
            <Icon name="chevronDown" size={16} className="flex-none text-muted-foreground" />
          </>
        ) : null}
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={vi.accountMenu.account}
              style={pos}
              onKeyDown={onMenuKey}
              className="pop fixed z-40 flex flex-col rounded-card border border-border bg-card p-1.5 shadow-float"
            >
              <p className="truncate px-3 pt-2 pb-2 text-sm font-bold">{name}</p>
              <Link
                role="menuitem"
                href={accountHref}
                onClick={() => setOpenAt(null)}
                className={itemClass}
              >
                <Icon name="student" size={18} />
                {vi.accountMenu.account}
              </Link>
              <Link
                role="menuitem"
                href={CHANGE_PASSWORD_PATH}
                onClick={() => setOpenAt(null)}
                className={itemClass}
              >
                <Icon name="key" size={18} />
                {vi.accountMenu.changePassword}
              </Link>
              <div role="separator" className="my-1 border-t border-border" />
              <ThemeSwitch />
              <div role="separator" className="my-1 border-t border-border" />
              <form action={signOut}>
                <button type="submit" role="menuitem" className={`${itemClass} text-danger`}>
                  <Icon name="logout" size={18} />
                  {vi.accountMenu.signOut}
                </button>
              </form>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/**
 * Dark mode as an iOS-style switch. It shows the theme in effect (the device's
 * when nothing was chosen) and turning it sets an explicit light / dark choice,
 * applied at once (data-theme on <html>) and kept in a cookie that the root
 * layout reads (src/lib/theme.ts). While a choice is stored, "Theo thiết bị"
 * goes back to following the device. Rendered only while the menu is open,
 * i.e. on the client, so it may read the document and matchMedia. Choosing
 * keeps the menu open so the change is seen.
 */
function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(() =>
    parseTheme(document.documentElement.dataset.theme),
  );
  const dark =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : theme === 'dark';
  function choose(next: Theme) {
    applyTheme(next);
    setTheme(next);
  }
  return (
    <div className="flex flex-col">
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={dark}
        onClick={() => choose(dark ? 'light' : 'dark')}
        className={`${itemClass} justify-between`}
      >
        <span className="flex items-center gap-3">
          <Icon name={dark ? 'moon' : 'sun'} size={18} />
          {vi.accountMenu.themeDark}
        </span>
        <span
          aria-hidden="true"
          className={`relative h-[31px] w-[51px] flex-none rounded-full transition-colors duration-200 motion-reduce:transition-none ${
            dark ? 'bg-primary' : 'bg-input'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-[27px] rounded-full bg-knob shadow-soft-sm transition-transform duration-200 ease-out motion-reduce:transition-none ${
              dark ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </span>
      </button>
      {theme === 'system' ? (
        <p className="px-3 pb-1 text-xs text-muted-foreground">{vi.accountMenu.themeFollowing}</p>
      ) : (
        <button
          type="button"
          role="menuitem"
          onClick={() => choose('system')}
          className="mx-1.5 mb-1 min-h-9 self-start rounded-[8px] px-1.5 text-left text-xs font-semibold text-primary hover:bg-brand-soft"
        >
          {vi.accountMenu.themeUseDevice}
        </button>
      )}
    </div>
  );
}

/** Where the fixed menu goes; sets the scale-in origin to match. */
function place(button: HTMLElement | null, placement: Placement): CSSProperties {
  const vw = window.innerWidth;
  const r = button?.getBoundingClientRect();
  const width = Math.min(MENU_WIDTH, vw - 2 * MARGIN);
  if (!r) return { top: 64, right: MARGIN, width };
  if (placement === 'top-start') {
    const left = Math.max(MARGIN, Math.min(r.left, vw - width - MARGIN));
    return {
      left,
      bottom: window.innerHeight - r.top + 8,
      width,
      ['--pop-origin' as string]: 'bottom left',
    };
  }
  const left = Math.max(MARGIN, Math.min(r.right - width, vw - width - MARGIN));
  return { left, top: r.bottom + 8, width, ['--pop-origin' as string]: 'top right' };
}
