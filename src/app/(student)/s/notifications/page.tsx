import { StudentHeader } from '@/components/shared/student-header';
import { NotificationList } from '@/features/notifications/components/notification-list';
import { readMyNotifications } from '@/features/notifications/queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

/** Student notifications (Phase 11): opening the page marks them read. */
export default async function StudentNotificationsPage() {
  const [user, items] = await Promise.all([requireRole('student'), readMyNotifications()]);
  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        title={vi.notifications.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <p className="text-sm text-muted-foreground">{vi.notifications.intro}</p>
      <NotificationList items={items} />
    </>
  );
}
