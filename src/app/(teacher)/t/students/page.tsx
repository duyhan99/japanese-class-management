import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { PageHeader } from '@/components/shared/page-header';
import { AccountStatusBadge } from '@/components/shared/status-badge';
import { ui } from '@/components/ui/styles';
import { ExportLink } from '@/features/exports/components/export-link';
import { avatarSrc, formatPhone } from '@/features/students/logic';
import { listStudents } from '@/features/students/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const s = vi.students;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.slice(0, 100) ?? '';
  const [, { total, items }] = await Promise.all([requireRole('teacher'), listStudents(q)]);

  return (
    <>
      <PageHeader
        ja={vi.ja.students}
        title={s.title}
        intro={s.intro}
        actions={
          <>
            <Link href="/t/students/import" className={ui.btnSecondary}>
              <Icon name="upload" size={18} />
              {s.import.button}
            </Link>
            <ExportLink href="/api/exports/students" />
            <Link href="/t/students/new" className={ui.btnPrimary}>
              <Icon name="plus" size={18} />
              {s.add}
            </Link>
          </>
        }
      />

      <form role="search" action="/t/students" className="relative max-w-md">
        <label htmlFor="student-search" className="sr-only">
          {s.searchLabel}
        </label>
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
          <Icon name="search" size={18} />
        </span>
        <input
          id="student-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={s.searchPlaceholder}
          enterKeyHint="search"
          className={`${ui.input} pl-10`}
        />
      </form>

      <section className={`${ui.card} relative flex flex-col p-3 md:p-4`}>
        <div className="absolute -top-14 right-8 hidden md:block">
          <Mochi className="w-20" />
        </div>
        <p className="px-3 pt-2 pb-1 text-sm text-muted-foreground">
          {q.trim() ? s.countFiltered(items.length, total) : s.count(total)}
        </p>
        {items.length === 0 ? (
          <EmptyState text={q ? s.noMatch(q) : s.empty}>
            {q ? null : (
              <Link href="/t/students/new" className={ui.btnSoft}>
                {s.add}
              </Link>
            )}
          </EmptyState>
        ) : (
          <ul className="flex flex-col">
            {items.map((r) => (
              <li key={r.id} className="border-t border-border first:border-t-0">
                <Link
                  href={`/t/students/${r.id}`}
                  className={`${ui.row} my-1 text-foreground no-underline`}
                >
                  <Avatar
                    name={r.fullName}
                    src={r.profileId ? avatarSrc(r.profileId, r.avatarPath) : null}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{r.fullName}</span>
                    <span className="block text-[13px] break-all text-muted-foreground">
                      {[r.email, r.phone ? formatPhone(r.phone) : null]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </span>
                  </span>
                  <AccountStatusBadge status={r.status} />
                  <span className="hidden text-muted-foreground sm:block">
                    <Icon name="chevronRight" size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
