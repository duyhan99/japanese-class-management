import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { ExportLink } from '@/features/exports/components/export-link';
import { ClassStatusBadge } from '@/features/classes/components/class-status-badge';
import { CLASS_FILTERS, parseClassFilter } from '@/features/classes/logic';
import { listClasses } from '@/features/classes/queries';
import { activeCounts } from '@/features/enrollments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import { formatLocalDate } from '@/lib/time';

const c = vi.classes;

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const raw = (await searchParams).status;
  const filter = parseClassFilter(Array.isArray(raw) ? raw[0] : raw);
  const [, items, counts] = await Promise.all([
    requireRole('teacher'),
    listClasses(filter),
    activeCounts(),
  ]);

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">{c.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{c.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportLink href="/api/exports/classes" />
          <Link href="/t/classes/new" className={`${ui.btnPrimary} no-underline`}>
            {c.add}
          </Link>
        </div>
      </div>

      <nav aria-label={c.filter.label} className="flex flex-wrap gap-2">
        {CLASS_FILTERS.map((f) => (
          <Link
            key={f}
            href={f === 'current' ? '/t/classes' : `/t/classes?status=${f}`}
            aria-current={f === filter ? 'page' : undefined}
            className={`${f === filter ? ui.btnSoft : ui.btnSecondary} no-underline`}
          >
            {c.filter[f]}
          </Link>
        ))}
      </nav>

      <section className={`${ui.card} flex flex-col p-5 md:p-6`}>
        {items.length === 0 ? (
          <p className="py-4 text-muted-foreground">
            {filter === 'current' ? c.empty : c.emptyFilter}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((k) => (
              <li key={k.id}>
                <Link
                  href={`/t/classes/${k.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg py-3 text-foreground no-underline hover:bg-brand-soft md:px-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      <span className="font-mono text-sm text-muted-foreground">{k.code}</span>{' '}
                      {k.name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {[
                        k.level,
                        vi.enrollments.roster.count(counts.get(k.id) ?? 0, k.capacity),
                        k.currentFee === null ? null : c.fees.perMonth(formatVnd(k.currentFee)),
                        k.locationName ?? c.noLocation,
                        k.startDate
                          ? `${formatLocalDate(k.startDate)}${k.endDate ? ` – ${formatLocalDate(k.endDate)}` : ''}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <ClassStatusBadge status={k.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
