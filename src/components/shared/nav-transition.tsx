'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createContext,
  useContext,
  useState,
  useTransition,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react';

/**
 * Moving around a calendar (list / week / month, previous / next) is a server
 * navigation that takes a moment. This keeps the old view on screen but dimmed
 * while the next one loads, slides the view switch at once, and plays an enter
 * animation when the new view arrives (13-Dec-2026). Everything is transform /
 * opacity, and it is off for prefers-reduced-motion.
 *
 * `NavTransition` renders no element of its own, so it can wrap parts of a page
 * without changing the page layout.
 */
type Dir = -1 | 0 | 1;
type Nav = {
  pending: boolean;
  /** Key of the view being loaded (what the switch should already show). */
  target: string | null;
  dir: Dir;
  go: (href: string, key?: string, dir?: Dir) => void;
};

const NavContext = createContext<Nav>({
  pending: false,
  target: null,
  dir: 0,
  go: () => {},
});

export function NavTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [target, setTarget] = useState<string | null>(null);
  const [dir, setDir] = useState<Dir>(0);
  const go = (href: string, key?: string, d: Dir = 0) => {
    setTarget(key ?? null);
    setDir(d);
    start(() => router.push(href));
  };
  return <NavContext value={{ pending, target, dir, go }}>{children}</NavContext>;
}

/** The key to show as current: the one just clicked while its page loads, else the real one. */
export function useShownKey(current: string): string {
  const nav = useContext(NavContext);
  return nav.pending && nav.target ? nav.target : current;
}

/** A link that navigates inside the transition; ctrl/cmd/middle click behave as usual. */
export function NavLink({
  href,
  navKey,
  slide = 0,
  onClick,
  ...rest
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string; navKey?: string; slide?: Dir }) {
  const nav = useContext(NavContext);
  return (
    <Link
      href={href}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        nav.go(href, navKey, slide);
      }}
      {...rest}
    />
  );
}

const COLS: Record<number, string> = {
  2: 'grid-cols-[repeat(2,minmax(5rem,1fr))]',
  3: 'grid-cols-[repeat(3,minmax(4.5rem,1fr))]',
};
const WIDTH: Record<number, string> = {
  2: 'w-[calc((100%-0.5rem)/2)]',
  3: 'w-[calc((100%-0.5rem)/3)]',
};
const SLIDE = ['translate-x-0', 'translate-x-full', 'translate-x-[200%]'] as const;

/** Segmented control whose pill slides to the clicked option before the page has loaded. */
export function SegmentedNav({
  label,
  current,
  options,
}: {
  label: string;
  current: string;
  options: readonly { key: string; label: string; href: string }[];
}) {
  const nav = useContext(NavContext);
  const shown = nav.pending && nav.target ? nav.target : current;
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === shown),
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative inline-grid self-start rounded-full border border-input bg-background p-1 ${COLS[options.length] ?? COLS[3]}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 rounded-full bg-primary shadow-btn transition-transform duration-200 ease-out motion-reduce:transition-none ${WIDTH[options.length] ?? WIDTH[3]} ${SLIDE[index] ?? SLIDE[0]}`}
      />
      {options.map((o) => (
        <NavLink
          key={o.key}
          href={o.href}
          navKey={o.key}
          aria-current={o.key === current ? 'page' : undefined}
          className={`relative z-10 inline-flex h-9 items-center justify-center rounded-full px-3.5 text-sm font-semibold no-underline transition-colors duration-200 motion-reduce:transition-none ${
            o.key === shown ? 'text-primary-foreground' : 'text-foreground'
          }`}
        >
          {o.label}
        </NavLink>
      ))}
    </div>
  );
}

/**
 * The part that changes with the view. A new `viewKey` mounts a fresh element,
 * which plays the enter animation (sliding from the side for previous / next);
 * while the next view loads the old one is dimmed.
 */
export function NavContent({
  viewKey,
  className = '',
  children,
}: {
  viewKey: string;
  className?: string;
  children: ReactNode;
}) {
  const nav = useContext(NavContext);
  return (
    <div
      key={viewKey}
      data-dir={nav.dir || undefined}
      aria-busy={nav.pending || undefined}
      className={`cal-enter transition-opacity duration-150 data-[pending]:opacity-60 ${className}`}
      {...(nav.pending ? { 'data-pending': '' } : {})}
    >
      {children}
    </div>
  );
}
