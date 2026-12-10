import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { AssignmentDeleteForm } from '@/features/assignments/components/assignment-admin-forms';
import { AssignmentBadge } from '@/features/assignments/components/assignment-badge';
import {
  assignmentState,
  filterAssignments,
  readAssignmentFilter,
  type AssignmentState,
} from '@/features/assignments/logic';
import { listAssignments, type AssignmentListItem } from '@/features/assignments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, nowMs } from '@/lib/time';

const a = vi.assignments;
const fl = a.filter;
const STATES: AssignmentState[] = ['draft', 'open', 'overdue', 'closed'];
const stateLabel: Record<AssignmentState, string> = {
  draft: a.status.draft,
  open: a.status.published,
  overdue: a.overdue,
  closed: a.status.closed,
};

/** Teacher: every assignment (Phase 8c, OD-11), filterable by class, state and tag. */
export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    class?: string | string[];
    state?: string | string[];
    tag?: string | string[];
  }>;
}) {
  const [, items, params] = await Promise.all([
    requireRole('teacher'),
    listAssignments(),
    searchParams,
  ]);
  const now = nowMs();
  const filter = readAssignmentFilter(params);
  const filtered = filterAssignments(items, filter, now);
  const active = Boolean(filter.classId || filter.state || filter.tag);
  // Options come from the assignments themselves: no extra query (OD-35).
  const classes = [...new Map(items.map((it) => [it.class.id, it.class])).values()].sort((x, y) =>
    x.code.localeCompare(y.code, 'vi'),
  );
  const tags = [
    ...new Map(items.flatMap((it) => it.tags).map((t) => [t.toLocaleLowerCase('vi'), t])).values(),
  ].sort((x, y) => x.localeCompare(y, 'vi'));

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
        <>
          <form
            method="get"
            aria-label={fl.heading}
            className={`${ui.card} flex flex-wrap items-end gap-3 p-4`}
          >
            <label className={`${ui.label} min-w-40 flex-1`}>
              {fl.class}
              <select name="class" defaultValue={filter.classId ?? ''} className={ui.input}>
                <option value="">{a.allClasses}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={`${ui.label} min-w-40 flex-1`}>
              {fl.state}
              <select name="state" defaultValue={filter.state ?? ''} className={ui.input}>
                <option value="">{fl.allStates}</option>
                {STATES.map((s) => (
                  <option key={s} value={s}>
                    {stateLabel[s]}
                  </option>
                ))}
              </select>
            </label>
            {tags.length > 0 ? (
              <label className={`${ui.label} min-w-40 flex-1`}>
                {a.form.tags}
                <select name="tag" defaultValue={filter.tag ?? ''} className={ui.input}>
                  <option value="">{fl.allTags}</option>
                  {tags.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="flex gap-2">
              <button type="submit" className={ui.btnSecondary}>
                <Icon name="filter" size={18} />
                {fl.apply}
              </button>
              {active ? (
                <Link href="/t/assignments" className={ui.btnSoft}>
                  {fl.clear}
                </Link>
              ) : null}
            </div>
          </form>
          {active ? (
            <p className="text-sm text-muted-foreground" role="status">
              {fl.count(filtered.length, items.length)}
            </p>
          ) : null}
          {filtered.length === 0 ? (
            <section className={ui.card}>
              <EmptyState text={fl.none} />
            </section>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((it) => (
                <li key={it.id}>
                  <AssignmentCard item={it} state={assignmentState(it, now)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function AssignmentCard({ item: it, state }: { item: AssignmentListItem; state: AssignmentState }) {
  const href = `/t/assignments/${it.id}`;
  return (
    <article className={`${ui.card} flex h-full flex-col gap-3 p-5`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] leading-snug font-bold break-words">
          <Link href={href} className="text-foreground no-underline hover:underline">
            {it.title}
          </Link>
        </h2>
        <AssignmentBadge state={state} />
      </div>
      {it.tags.length > 0 ? (
        <ul aria-label={a.form.tags} className="flex flex-wrap gap-1.5">
          {it.tags.map((t) => (
            <li
              key={t}
              className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-semibold text-brand-ink"
            >
              {t}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {[
          it.class.code,
          it.source,
          it.publishedAt ? a.assignedOn(formatDate(it.publishedAt)) : a.notAssigned,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="text-sm text-muted-foreground">
        {[
          it.dueAt ? a.due(formatDate(it.dueAt)) : a.noDue,
          state !== 'draft' ? a.submittedCount(it.submitted, it.enrolled) : null,
          it.graded ? a.grading.gradedCount(it.graded) : null,
          it.resultsReleasedAt ? a.release.badge : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="mt-auto flex flex-wrap items-start gap-2 pt-1">
        <Link href={href} aria-label={a.viewLabel(it.title)} className={ui.btnSoft}>
          {a.view}
        </Link>
        {it.status === 'draft' ? (
          <AssignmentDeleteForm assignmentId={it.id} compact={{ title: it.title }} />
        ) : null}
      </div>
    </article>
  );
}
