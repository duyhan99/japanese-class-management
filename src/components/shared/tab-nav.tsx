'use client';

import { NavLink, useShownKey } from '@/components/shared/nav-transition';

export type TabItem = { key: string; label: string; href: string };

/**
 * Sections of a detail page (B3): a list of links, one per `?tab=`. Server-side
 * navigation, so `aria-current="page"` rather than the in-page tab roles. Scrolls
 * sideways on a narrow phone; the pill reacts at once, before the page has loaded.
 */
export function TabNav({
  label,
  current,
  tabs,
}: {
  label: string;
  current: string;
  tabs: readonly TabItem[];
}) {
  const shown = useShownKey(current);
  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max min-w-full gap-1 border-b border-border">
        {tabs.map((t) => (
          <li key={t.key}>
            <NavLink
              href={t.href}
              navKey={t.key}
              aria-current={t.key === current ? 'page' : undefined}
              className={`-mb-px inline-flex h-11 items-center rounded-t-control border-b-2 px-4 text-[15px] font-semibold whitespace-nowrap no-underline transition-colors duration-150 motion-reduce:transition-none ${
                t.key === shown
                  ? 'border-primary bg-brand-soft text-primary'
                  : 'border-transparent text-muted-foreground hover:bg-brand-soft hover:text-foreground'
              }`}
            >
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
