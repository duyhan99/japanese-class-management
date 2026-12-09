import { PageHeader } from '@/components/shared/page-header';
import { NotificationList } from '@/features/notifications/components/notification-list';
import { readMyNotifications } from '@/features/notifications/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

/** Teacher notifications (Phase 11): opening the page marks them read. */
export default async function TeacherNotificationsPage() {
  const [, items] = await Promise.all([requireRole('teacher'), readMyNotifications()]);
  return (
    <>
      <PageHeader
        title={vi.notifications.title}
        intro={vi.notifications.intro}
        back={{ href: '/t', label: vi.notifications.back }}
      />
      <NotificationList items={items} />
    </>
  );
}
