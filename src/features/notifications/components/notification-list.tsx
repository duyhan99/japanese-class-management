import { EmptyState } from '@/components/shared/empty-state';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import type { NotificationItem } from '../logic';
import { NotificationRow } from './notification-row';

/** Notification list shared by the student and teacher pages. */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  if (items.length === 0) {
    return (
      <section className={ui.card}>
        <EmptyState compact text={vi.notifications.empty} />
      </section>
    );
  }
  return (
    <ul className={`${ui.card} flex flex-col divide-y divide-border p-2`}>
      {items.map((item) => (
        <li key={item.id}>
          <NotificationRow item={item} />
        </li>
      ))}
    </ul>
  );
}
