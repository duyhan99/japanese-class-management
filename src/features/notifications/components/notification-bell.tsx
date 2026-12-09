'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Icon } from '@/components/shared/icon';
import { vi } from '@/lib/i18n/vi';

import { badgeText } from '../logic';

/**
 * Bell with the unread count (Phase 11, OD-42). The count is fetched in the
 * background after every navigation, so pages never wait for it.
 */
export function NotificationBell({ href }: { href: '/s/notifications' | '/t/notifications' }) {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const onList = pathname === href;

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

  const badge = onList ? null : badgeText(count);
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={vi.notifications.open(badge ? count : 0)}
      aria-current={onList ? 'page' : undefined}
      className={`relative flex size-11 flex-none items-center justify-center rounded-full border border-border no-underline hover:bg-brand-soft ${
        onList ? 'bg-brand-soft text-primary' : 'bg-card text-foreground'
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
    </Link>
  );
}
