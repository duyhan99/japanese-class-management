import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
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
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">{s.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{s.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportLink href="/api/exports/students" />
          <Link href="/t/students/new" className={`${ui.btnPrimary} no-underline`}>
            {s.add}
          </Link>
        </div>
      </div>

      <form role="search" className="flex gap-2" action="/t/students">
        <label htmlFor="student-search" className="sr-only">
          {s.searchLabel}
        </label>
        <input
          id="student-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={s.searchPlaceholder}
          className={`${ui.input} max-w-md`}
        />
        <button type="submit" className={ui.btnSecondary}>
          {s.search}
        </button>
      </form>

      <section className={`${ui.card} flex flex-col p-5 md:p-6`}>
        <p className="text-sm text-muted-foreground">
          {q.trim() ? s.countFiltered(items.length, total) : s.count(total)}
        </p>
        {items.length === 0 ? (
          <p className="py-4 text-muted-foreground">{q ? s.noMatch(q) : s.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/t/students/${r.id}`}
                  className="flex items-center gap-3 rounded-lg py-3 text-foreground no-underline hover:bg-brand-soft md:px-2"
                >
                  <Avatar
                    name={r.fullName}
                    src={r.profileId ? avatarSrc(r.profileId, r.avatarPath) : null}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.fullName}</span>
                    <span className="block text-sm break-all text-muted-foreground">
                      {[r.email, r.phone ? formatPhone(r.phone) : null]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </span>
                  </span>
                  <AccountStatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
