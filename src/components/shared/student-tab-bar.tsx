'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { vi } from '@/lib/i18n/vi';

import { BrandLogo } from './brand-logo';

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
  materials: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  assignments: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  account: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
};

// No Điểm danh tab (OD-37) and no Học phí tab (OD-36). On phones the "Tôi" tab is
// hidden (six tabs do not fit); the avatar in StudentHeader links to the account page.
const tabs = [
  { href: '/s', label: vi.student.nav.home, ja: vi.ja.dashboard, icon: icons.home, exact: true },
  {
    href: '/s/schedule',
    label: vi.student.nav.schedule,
    ja: vi.ja.schedule,
    icon: icons.schedule,
    exact: false,
  },
  {
    href: '/s/classes',
    label: vi.student.nav.classes,
    ja: vi.ja.classes,
    icon: icons.classes,
    exact: false,
  },
  {
    href: '/s/materials',
    label: vi.student.nav.materials,
    ja: vi.ja.materials,
    icon: icons.materials,
    exact: false,
  },
  {
    href: '/s/assignments',
    label: vi.student.nav.assignments,
    ja: vi.ja.assignments,
    icon: icons.assignments,
    exact: false,
  },
  {
    href: '/s/account',
    label: vi.student.nav.account,
    ja: vi.ja.account,
    icon: icons.account,
    exact: false,
  },
] as const;

/**
 * Bottom tab bar on phones; from `md` up the same links become a sidebar on the
 * left (like the teacher's), so the student pages use the wider screen.
 */
export function StudentTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={vi.student.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card px-2.5 pt-1.5 pb-[max(env(safe-area-inset-bottom),14px)] md:inset-y-0 md:right-auto md:flex md:w-60 md:flex-col md:gap-6 md:overflow-y-auto md:border-t-0 md:border-r md:px-3.5 md:py-5.5"
    >
      <div className="hidden min-w-0 items-center gap-2.5 px-1.5 md:flex">
        <BrandLogo />
        <p className="text-base leading-tight font-bold">{vi.teacher.brand}</p>
      </div>
      <ul className="mx-auto flex w-full max-w-md justify-around md:mx-0 md:max-w-none md:flex-col md:gap-1">
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <li
              key={t.href}
              className={`flex-1 md:flex-none ${t.href === '/s/account' ? 'max-md:hidden' : ''}`}
            >
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs no-underline md:h-11 md:min-h-0 md:flex-row md:justify-start md:gap-3 md:rounded-row md:px-3 md:text-[15px] ${
                  active
                    ? 'font-bold text-primary md:bg-brand-soft'
                    : 'font-medium text-muted-foreground md:text-foreground md:hover:bg-background'
                }`}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full md:w-auto ${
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
                <span className="md:min-w-0 md:flex-1 md:truncate">{t.label}</span>
                <span
                  lang="ja"
                  aria-hidden="true"
                  className={`font-jp hidden text-xs font-medium md:inline ${
                    active ? 'text-primary' : 'text-muted-foreground'
                  }`}
                >
                  {t.ja}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
