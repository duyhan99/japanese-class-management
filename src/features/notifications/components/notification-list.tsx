import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';
import { formatDateTime } from '@/lib/time';

import { notificationView, type NotificationItem } from '../logic';

const n = vi.notifications;

/** Notification list shared by the student and teacher pages. */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  if (items.length === 0) {
    return (
      <section className={ui.card}>
        <EmptyState compact text={n.empty} />
      </section>
    );
  }
  return (
    <ul className={`${ui.card} flex flex-col divide-y divide-border p-2`}>
      {items.map((item) => {
        const v = notificationView(item);
        return (
          <li key={item.id}>
            <Link
              href={v.href}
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
                  {item.isNew ? <span className="sr-only">{n.new}: </span> : null}
                  {v.title}
                </span>
                {v.detail ? (
                  <span className="text-sm break-words text-muted-foreground">{v.detail}</span>
                ) : null}
                <span className="text-[13px] text-muted-foreground">
                  {formatDateTime(item.createdAt)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
