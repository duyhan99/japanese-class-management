'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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

/** Sidebar menu (design.md 3.1 nav-item); a scrolling row on small screens. */
export function TeacherNav() {
  const pathname = usePathname();
  return (
    <ul className="-mx-1 flex flex-row gap-1 overflow-x-auto px-1 pb-1 md:mx-0 md:flex-col md:overflow-visible md:p-0">
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href} className="flex-none">
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex h-11 items-center gap-3 rounded-row px-3 text-[15px] whitespace-nowrap no-underline ${
                active
                  ? 'bg-brand-soft font-bold text-primary'
                  : 'font-medium text-foreground hover:bg-background'
              }`}
            >
              <Icon name={item.icon} />
              <span className="md:flex-1">{item.label}</span>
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
  );
}
