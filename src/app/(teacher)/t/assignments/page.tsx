import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { AssignmentBadge } from '@/features/assignments/components/assignment-badge';
import { assignmentState } from '@/features/assignments/logic';
import { listAssignments } from '@/features/assignments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, nowMs } from '@/lib/time';

const a = vi.assignments;

/** Teacher: every assignment (Phase 8c, OD-11). */
export default async function AssignmentsPage() {
  const [, items] = await Promise.all([requireRole('teacher'), listAssignments()]);
  const now = nowMs();
  return (
    <>
      <PageHeader
        ja={vi.ja.assignments}
        title={a.title}
        intro={a.intro}
        actions={
          <Link href="/t/assignments/new" className={ui.btnPrimary}>
            <Icon name="plus" size={18} />
            {a.add}
          </Link>
        }
      />
      {items.length === 0 ? (
        <section className={ui.card}>
          <EmptyState text={a.empty} />
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => {
            const state = assignmentState(it, now);
            return (
              <li key={it.id}>
                <Link
                  href={`/t/assignments/${it.id}`}
                  className={`${ui.cardLink} flex h-full items-start gap-4 p-5`}
                >
                  <StickerIcon name="pencil" tone={state === 'draft' ? 'cream' : 'brand'} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-bold break-words">{it.title}</span>
                    <span className="text-sm text-muted-foreground">
                      {it.class.code} · {it.dueAt ? a.due(formatDate(it.dueAt)) : a.noDue}
                    </span>
                    {state !== 'draft' ? (
                      <span className="text-sm text-muted-foreground">
                        {[
                          a.submittedCount(it.submitted, it.enrolled),
                          it.graded ? a.grading.gradedCount(it.graded) : null,
                          it.resultsReleasedAt ? a.release.badge : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    ) : null}
                    <span>
                      <AssignmentBadge state={state} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
