import Link from 'next/link';

import { Avatar } from './avatar';

/** Shared header for every student tab (mockup: "Đầu trang học viên"). */
export function StudentHeader({
  eyebrow,
  title,
  name,
  avatarSrc = null,
}: {
  eyebrow: string;
  title: string;
  name: string;
  avatarSrc?: string | null;
}) {
  return (
    <header className="flex min-h-14 items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-0.5 text-2xl leading-tight font-bold">{title}</h1>
      </div>
      <Link href="/s/account" aria-label={name} className="flex-none rounded-full no-underline">
        <Avatar name={name} src={avatarSrc} />
      </Link>
    </header>
  );
}
