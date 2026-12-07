import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { classToneBg, ui } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { RequestActions } from '@/features/enrollments/components/request-actions';
import { activeCounts, listPendingRequests } from '@/features/enrollments/queries';
import { formatPhone } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDateTime } from '@/lib/time';

const t = vi.enrollments.requests;

/** Pending enrollment requests across all classes, oldest first (BR-ENR-04). */
export default async function RequestsPage() {
  const [, requests, counts] = await Promise.all([
    requireRole('teacher'),
    listPendingRequests(),
    activeCounts(),
  ]);

  return (
    <>
      <PageHeader ja={vi.ja.requests} title={t.title} intro={t.intro} />
      {requests.length === 0 ? (
        <section className={ui.card}>
          <EmptyState mood="relax" text={t.empty} />
        </section>
      ) : (
        <ul className="stagger grid gap-4 lg:grid-cols-2">
          {requests.map((r) => (
            <li key={r.id} className={`leave-on-busy ${ui.card} ${ui.cardBody}`}>
              <div className="flex items-center gap-3">
                <Avatar name={r.fullName} src={null} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link
                    href={`/t/students/${r.studentId}`}
                    className="font-bold break-words text-foreground no-underline hover:underline"
                  >
                    {r.fullName}
                  </Link>
                  <span className="text-[13px] text-muted-foreground">
                    {t.sentAt(formatDateTime(r.createdAt))}
                    {r.phone ? ` · ${formatPhone(r.phone)}` : ''}
                  </span>
                </div>
              </div>
              <Link
                href={`/t/classes/${r.classId}`}
                className={`${ui.row} text-foreground no-underline`}
              >
                <span
                  aria-hidden="true"
                  className={`h-9 w-1.5 flex-none rounded ${classToneBg[classTone(r.classCode)]}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{r.className}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {r.classCode} · {t.seats(counts.get(r.classId) ?? 0, r.capacity)}
                  </span>
                </span>
                <Icon name="chevronRight" size={18} className="text-muted-foreground" />
              </Link>
              {r.note ? (
                <p className="rounded-control bg-background px-3.5 py-2.5 text-sm">
                  {t.note(r.note)}
                </p>
              ) : null}
              <RequestActions requestId={r.id} name={r.fullName} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
