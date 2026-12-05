import Link from 'next/link';

/** Shared header for every student tab (mockup: "Đầu trang học viên"). */
export function StudentHeader({
  eyebrow,
  title,
  name,
}: {
  eyebrow: string;
  title: string;
  name: string;
}) {
  const initial = name.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() ?? '?';
  return (
    <header className="flex min-h-14 items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-0.5 text-2xl leading-tight font-bold">{title}</h1>
      </div>
      <Link
        href="/s/account"
        aria-label={name}
        className="flex size-11 flex-none items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground no-underline"
      >
        {initial}
      </Link>
    </header>
  );
}
