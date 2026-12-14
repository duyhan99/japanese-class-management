'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';

import { NotificationBell } from '@/features/notifications/components/notification-bell';
import { vi } from '@/lib/i18n/vi';

import { Icon, type IconName } from './icon';

type NavItem = { href: string; label: string; ja: string; icon: IconName; exact: boolean };

const item = (href: string, label: string, ja: string, icon: IconName, exact = false): NavItem => ({
  href,
  label,
  ja,
  icon,
  exact,
});

// Dashboard on its own, then three groups (labels in vi.ts). Routes are unchanged.
const home = item('/t', vi.teacher.nav.dashboard, vi.ja.dashboard, 'home', true);
const groups: { id: string; label: string; items: NavItem[] }[] = [
  {
    id: 'teaching',
    label: vi.teacher.nav.groups.teaching,
    items: [
      item('/t/schedule', vi.teacher.nav.schedule, vi.ja.schedule, 'calendar'),
      item('/t/classes', vi.teacher.nav.classes, vi.ja.classes, 'book'),
      item('/t/assignments', vi.teacher.nav.assignments, vi.ja.assignments, 'pencil'),
      item('/t/materials', vi.teacher.nav.materials, vi.ja.materials, 'file'),
    ],
  },
  {
    id: 'students',
    label: vi.teacher.nav.groups.students,
    items: [
      item('/t/students', vi.teacher.nav.students, vi.ja.students, 'students'),
      item('/t/requests', vi.teacher.nav.requests, vi.ja.requests, 'inbox'),
      item('/t/locations', vi.teacher.nav.locations, vi.ja.locations, 'pin'),
    ],
  },
  {
    id: 'money',
    label: vi.teacher.nav.groups.money,
    items: [item('/t/tuition', vi.teacher.nav.tuition, vi.ja.tuition, 'wallet')],
  },
];
const items: NavItem[] = [home, ...groups.flatMap((g) => g.items)];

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
  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const current = items.find(isActive);
  const renderItem = (item: NavItem) => {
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
  };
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
      <div id={listId} className={`${open ? 'anim-drop flex' : 'hidden'} flex-col gap-3 md:flex`}>
        <ul className="grid grid-cols-2 gap-1 md:flex md:flex-col">{renderItem(home)}</ul>
        {groups.map((g) => (
          <div
            key={g.id}
            role="group"
            aria-labelledby={`${listId}-${g.id}`}
            className="flex flex-col gap-1"
          >
            <p
              id={`${listId}-${g.id}`}
              className="px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              {g.label}
            </p>
            <ul className="grid grid-cols-2 gap-1 md:flex md:flex-col">
              {g.items.map(renderItem)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
