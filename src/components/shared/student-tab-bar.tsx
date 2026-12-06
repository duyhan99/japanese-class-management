'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { vi } from '@/lib/i18n/vi';

const icons = {
  home: <path d="M4 11l8-7 8 7v9H4z" />,
  schedule: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  classes: (
    <>
      <path d="M4 5h11a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3z" />
      <path d="M4 17a3 3 0 0 1 3-3h11" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
};

// No Điểm danh tab (OD-37) and no Học phí tab (OD-36).
const tabs = [
  { href: '/s', label: vi.student.nav.home, icon: icons.home, exact: true },
  { href: '/s/schedule', label: vi.student.nav.schedule, icon: icons.schedule, exact: false },
  { href: '/s/classes', label: vi.student.nav.classes, icon: icons.classes, exact: false },
  { href: '/s/account', label: vi.student.nav.account, icon: icons.account, exact: false },
] as const;

export function StudentTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={vi.student.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card px-2.5 pt-1.5 pb-[max(env(safe-area-inset-bottom),14px)]"
    >
      <ul className="mx-auto flex max-w-md justify-around">
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs no-underline ${
                  active ? 'font-bold text-primary' : 'font-medium text-muted-foreground'
                }`}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full ${
                    active ? 'bg-brand-soft' : ''
                  }`}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {t.icon}
                  </svg>
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
