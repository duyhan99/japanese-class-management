'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';

import { NotificationBell } from '@/features/notifications/components/notification-bell';
import { vi } from '@/lib/i18n/vi';

import { Icon, type IconName } from './icon';

const items: { href: string; label: string; ja: string; icon: IconName; exact: boolean }[] = [
  { href: '/t', label: vi.teacher.nav.dashboard, ja: vi.ja.dashboard, icon: 'home', exact: true },
  {
    href: '/t/students',
    label: vi.teacher.nav.students,
    ja: vi.ja.students,
    icon: 'students',
    exact: false,
  },
  {
    href: '/t/schedule',
    label: vi.teacher.nav.schedule,
    ja: vi.ja.schedule,
    icon: 'calendar',
    exact: false,
  },
  {
    href: '/t/classes',
    label: vi.teacher.nav.classes,
    ja: vi.ja.classes,
    icon: 'book',
    exact: false,
  },
  {
    href: '/t/materials',
    label: vi.teacher.nav.materials,
    ja: vi.ja.materials,
    icon: 'file',
    exact: false,
  },
  {
    href: '/t/assignments',
    label: vi.teacher.nav.assignments,
    ja: vi.ja.assignments,
    icon: 'pencil',
    exact: false,
  },
  {
    href: '/t/tuition',
    label: vi.teacher.nav.tuition,
    ja: vi.ja.tuition,
    icon: 'wallet',
    exact: false,
  },
  {
    href: '/t/requests',
    label: vi.teacher.nav.requests,
    ja: vi.ja.requests,
    icon: 'inbox',
    exact: false,
  },
  {
    href: '/t/locations',
    label: vi.teacher.nav.locations,
    ja: vi.ja.locations,
    icon: 'pin',
    exact: false,
  },
];

/**
 * Sidebar menu (design.md 3.1 nav-item). On phones the list collapses behind a
 * menu button next to the brand that shows the current page; it closes again
 * when the page changes (the open state is remembered per pathname).
 */
export function TeacherNav({
  brand,
  account,
}: {
  brand: React.ReactNode;
  /** Avatar menu for the phone top bar (the sidebar has its own at the bottom). */
  account: React.ReactNode;
}) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const listId = useId();
  const isActive = (item: (typeof items)[number]) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const current = items.find(isActive);
  return (
    <div
      className="flex flex-col gap-3 md:gap-6"
      onKeyDown={(ev) => {
        if (ev.key === 'Escape') setOpenAt(null);
      }}
    >
      <div className="flex items-center justify-between gap-3">
        {brand}
        <div className="flex items-center gap-1.5 min-[400px]:gap-2">
          <NotificationBell href="/t/notifications" align="left" />
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={open ? vi.teacher.nav.close : vi.teacher.nav.open}
            onClick={() => setOpenAt(open ? null : pathname)}
            className={`flex h-11 min-w-0 items-center gap-2 rounded-full border border-border px-3.5 text-sm font-semibold md:hidden ${
              open ? 'bg-brand-soft text-primary' : 'bg-card text-foreground'
            }`}
          >
            {current ? (
              <>
                <Icon name={current.icon} size={18} />
                <span className="truncate max-[430px]:hidden">{current.label}</span>
              </>
            ) : null}
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
          <div className="md:hidden">{account}</div>
        </div>
      </div>
      <ul
        id={listId}
        className={`${open ? 'anim-drop grid' : 'hidden'} grid-cols-2 gap-1 md:flex md:flex-col`}
      >
        {items.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setOpenAt(null)}
                className={`flex h-11 items-center gap-3 rounded-row px-3 text-[15px] no-underline ${
                  active
                    ? 'bg-brand-soft font-bold text-primary'
                    : 'font-medium text-foreground hover:bg-background'
                }`}
              >
                <Icon name={item.icon} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <span
                  lang="ja"
                  aria-hidden="true"
                  className={`font-jp hidden text-xs font-medium md:inline ${
                    active ? 'text-primary' : 'text-muted-foreground'
                  }`}
                >
                  {item.ja}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
