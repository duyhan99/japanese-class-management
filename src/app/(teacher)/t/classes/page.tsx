import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { ClassCard } from '@/features/classes/components/class-card';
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
    <>
      <PageHeader
        ja={vi.ja.classes}
        title={c.title}
        intro={c.intro}
        actions={
          <>
            <ExportLink href="/api/exports/classes" />
            <Link href="/t/classes/new" className={ui.btnPrimary}>
              <Icon name="plus" size={18} />
              {c.add}
            </Link>
          </>
        }
      />

      <nav aria-label={c.filter.label} className="flex flex-wrap gap-2">
        {CLASS_FILTERS.map((f) => (
          <Link
            key={f}
            href={f === 'current' ? '/t/classes' : `/t/classes?status=${f}`}
            aria-current={f === filter ? 'page' : undefined}
            className={f === filter ? ui.chipActive : ui.chip}
          >
            {c.filter[f]}
          </Link>
        ))}
      </nav>

      {items.length === 0 && filter !== 'current' ? (
        <section className={ui.card}>
          <EmptyState text={c.emptyFilter} />
        </section>
      ) : (
        <ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((k) => (
            <li key={k.id}>
              <ClassCard
                href={`/t/classes/${k.id}`}
                code={k.code}
                name={k.name}
                status={<ClassStatusBadge status={k.status} />}
                meta={[
                  {
                    icon: 'calendar',
                    text: k.startDate
                      ? `${formatLocalDate(k.startDate)}${k.endDate ? ` – ${formatLocalDate(k.endDate)}` : ''}`
                      : c.noDates,
                  },
                  { icon: 'pin', text: k.locationName ?? c.noLocation },
                  {
                    icon: 'wallet',
                    text:
                      k.currentFee === null
                        ? c.fees.none
                        : c.fees.perMonth(formatVnd(k.currentFee)),
                  },
                ]}
                seats={{ count: counts.get(k.id) ?? 0, capacity: k.capacity }}
              />
            </li>
          ))}
          {filter === 'current' ? (
            <li>
              <Link
                href="/t/classes/new"
                className={`${ui.cardDashed} flex h-full min-h-60 flex-col items-center justify-center gap-2 p-6 text-center font-semibold text-primary no-underline hover:bg-card`}
              >
                <span className="grid size-11 place-items-center rounded-full bg-brand-soft">
                  <Icon name="plus" />
                </span>
                {items.length === 0 ? c.empty : null}
                <span>{c.add}</span>
              </Link>
            </li>
          ) : null}
        </ul>
      )}
    </>
  );
}
