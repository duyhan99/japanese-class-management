import Link from 'next/link';

import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { assignmentState, formatScore } from '@/features/assignments/logic';
import { getMyAssignments, type MyAssignment } from '@/features/assignments/queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, nowMs, todayLongDate } from '@/lib/time';

const t = vi.student.assignments;

/** Student "Bài tập" tab (Phase 8c, OD-11): to do, submitted, closed. */
export default async function StudentAssignmentsPage() {
  const [user, items] = await Promise.all([requireRole('student'), getMyAssignments()]);
  const now = nowMs();
  const todo = items.filter((a) => a.status === 'published' && !a.submittedAt);
  const done = items.filter((a) => a.submittedAt);
  const closed = items.filter((a) => a.status === 'closed' && !a.submittedAt);
  const multipleClasses = new Set(items.map((i) => i.classCode)).size > 1;
  const groups = [
    { key: 'todo', title: t.todo, list: todo },
    { key: 'done', title: t.done, list: done },
    { key: 'closed', title: t.closed, list: closed },
  ].filter((g) => g.list.length);
  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.assignments}
        title={t.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      {items.length === 0 ? (
        <section className={ui.card}>
          <EmptyState compact text={t.empty} />
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.key} aria-labelledby={`g-${g.key}`} className="flex flex-col gap-3">
            <h2 id={`g-${g.key}`} className="text-lg font-bold">
              {g.title} ({g.list.length})
            </h2>
            <ul className="grid gap-3 md:grid-cols-2 md:items-start">
              {g.list.map((a) => (
                <Item key={a.id} a={a} now={now} showClass={multipleClasses} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function Item({ a, now, showClass }: { a: MyAssignment; now: number; showClass: boolean }) {
  const state = assignmentState(a, now);
  return (
    <li>
      <Link
        href={`/s/assignments/${a.id}`}
        className={`${ui.cardLink} flex h-full items-start gap-3 p-5`}
      >
        <StickerIcon
          name="pencil"
          tone={a.submittedAt ? 'mint' : state === 'closed' ? 'cream' : 'brand'}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-bold break-words">{a.title}</span>
          <span className="text-sm text-muted-foreground">
            {[showClass ? a.classCode : null, a.dueAt ? t.due(formatDate(a.dueAt)) : t.noDue]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="flex flex-wrap gap-2">
            {a.score !== null && a.maxScore !== null ? (
              <Badge
                tone="brand"
                mark="★"
                label={t.scoreBadge(formatScore(a.score), formatScore(a.maxScore))}
              />
            ) : a.hasFeedback ? (
              <Badge tone="brand" mark="✎" label={t.feedbackBadge} />
            ) : null}
            {a.submittedAt ? (
              a.isLate ? (
                <Badge tone="warning" mark="!" label={t.late} />
              ) : (
                <Badge tone="success" mark="✓" label={t.done} />
              )
            ) : state === 'overdue' ? (
              <Badge tone="danger" mark="!" label={t.notSubmitted} />
            ) : (
              <Badge tone="neutral" mark="○" label={t.notSubmitted} />
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
