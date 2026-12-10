import { ui } from '@/components/ui/styles';

import { AccountMenu } from './account-menu';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

/** Shared header for every student tab (design.md 4.2 "/s"). */
export function StudentHeader({
  eyebrow,
  ja,
  title,
  name,
  avatarSrc = null,
}: {
  eyebrow: string;
  /** Decorative Japanese word after the eyebrow (hidden from screen readers). */
  ja?: string;
  title: string;
  name: string;
  avatarSrc?: string | null;
}) {
  return (
    <header className="flex min-h-14 items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">
          {eyebrow}
          {ja ? (
            <>
              <span aria-hidden="true"> · </span>
              <span lang="ja" aria-hidden="true" className={`${ui.eyebrowJa} whitespace-nowrap`}>
                {ja}
              </span>
            </>
          ) : null}
        </p>
        <h1 className="mt-0.5 text-[1.625rem] leading-tight font-bold">{title}</h1>
      </div>
      <div className="flex flex-none items-center gap-2">
        <NotificationBell href="/s/notifications" />
        <AccountMenu
          name={name}
          avatarSrc={avatarSrc}
          accountHref="/s/account"
          placement="bottom-end"
          variant="avatar"
        />
      </div>
    </header>
  );
}
