'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { vi } from '@/lib/i18n/vi';

const items = [
  { href: '/t', label: vi.teacher.nav.dashboard, exact: true },
  { href: '/t/students', label: vi.teacher.nav.students, exact: false },
  { href: '/t/schedule', label: vi.teacher.nav.schedule, exact: false },
  { href: '/t/classes', label: vi.teacher.nav.classes, exact: false },
  { href: '/t/tuition', label: vi.teacher.nav.tuition, exact: false },
  { href: '/t/requests', label: vi.teacher.nav.requests, exact: false },
  { href: '/t/locations', label: vi.teacher.nav.locations, exact: false },
] as const;

export function TeacherNav() {
  const pathname = usePathname();
  return (
    <ul className="flex flex-row flex-wrap gap-1 md:flex-col">
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex h-11 items-center rounded-lg px-3 no-underline ${
                active
                  ? 'bg-brand-soft font-bold text-primary'
                  : 'text-foreground hover:bg-brand-soft'
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
