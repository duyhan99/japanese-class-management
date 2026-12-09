import Link from 'next/link';

import { vi } from '@/lib/i18n/vi';
import { formatDateTime } from '@/lib/time';

import { notificationView, type NotificationItem } from '../logic';

/** One notification as a link to what it is about; used by the bell panel and the page. */
export function NotificationRow({
  item,
  onNavigate,
}: {
  item: NotificationItem;
  onNavigate?: () => void;
}) {
  const v = notificationView(item);
  return (
    <Link
      href={v.href}
      prefetch={false}
      onClick={onNavigate}
      className={`flex items-start gap-3 rounded-row px-3 py-3 text-foreground no-underline hover:bg-background ${
        item.isNew ? 'bg-brand-soft/50' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-2 size-2 flex-none rounded-full ${item.isNew ? 'bg-primary' : 'bg-transparent'}`}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`break-words ${item.isNew ? 'font-bold' : 'font-medium'}`}>
          {item.isNew ? <span className="sr-only">{vi.notifications.new}: </span> : null}
          {v.title}
        </span>
        {v.detail ? (
          <span className="text-sm break-words text-muted-foreground">{v.detail}</span>
        ) : null}
        <span className="text-[13px] text-muted-foreground">{formatDateTime(item.createdAt)}</span>
      </span>
    </Link>
  );
}
