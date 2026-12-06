import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { RequestActions } from '@/features/enrollments/components/request-actions';
import { activeCounts, listPendingRequests } from '@/features/enrollments/queries';
import { formatPhone } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDateTime } from '@/lib/time';

const t = vi.enrollments.requests;

/** Pending enrollment requests across all classes, oldest first (BR-ENR-04). */
export default async function RequestsPage() {
  await requireRole('teacher');
  const requests = await listPendingRequests();
  const counts = await activeCounts([...new Set(requests.map((r) => r.classId))]);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-2xl text-muted-foreground">{t.intro}</p>
      </div>
      <section className={`${ui.card} flex flex-col p-5 md:p-6`}>
        {requests.length === 0 ? (
          <p className="py-4 text-muted-foreground">{t.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/t/students/${r.studentId}`} className="font-semibold">
                    {r.fullName}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {t.sentAt(formatDateTime(r.createdAt))}
                  </span>
                </div>
                <p className="text-sm">
                  <Link href={`/t/classes/${r.classId}`}>
                    <span className="font-mono">{r.classCode}</span> {r.className}
                  </Link>
                  {' · '}
                  <span className="text-muted-foreground">
                    {t.seats(counts.get(r.classId) ?? 0, r.capacity)}
                  </span>
                </p>
                {r.phone ? (
                  <p className="text-sm text-muted-foreground">{formatPhone(r.phone)}</p>
                ) : null}
                {r.note ? <p className="text-sm">{t.note(r.note)}</p> : null}
                <RequestActions requestId={r.id} name={r.fullName} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
