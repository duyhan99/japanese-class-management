import { notFound } from 'next/navigation';
import { z } from 'zod';

import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import {
  AssignmentDeleteForm,
  AssignmentStatusForm,
} from '@/features/assignments/components/assignment-admin-forms';
import { AssignmentBadge } from '@/features/assignments/components/assignment-badge';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import { AttachmentManager } from '@/features/assignments/components/attachment-manager';
import { GradeForm, ReleaseForm } from '@/features/assignments/components/grading-forms';
import { assignmentState, formatScore } from '@/features/assignments/logic';
import { getAssignment, type RosterRow } from '@/features/assignments/queries';
import { formatBytes } from '@/features/materials/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, formatDateTime, nowMs, toLocalDate } from '@/lib/time';

const a = vi.assignments;
const sb = a.submissions;

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [, item] = await Promise.all([requireRole('teacher'), getAssignment(id)]);
  if (!item) notFound();
  const state = assignmentState(item, nowMs());
  const submitted = item.roster.filter((r) => r.submission && r.enrolled).length;
  const enrolled = item.roster.filter((r) => r.enrolled).length;
  const graded = item.roster.filter((r) => r.submission?.gradedAt).length;
  return (
    <>
      <PageHeader
        ja={vi.ja.assignments}
        title={item.title}
        intro={[
          `${item.class.code} · ${item.class.name}`,
          item.source,
          item.tags.length ? item.tags.join(', ') : null,
          item.publishedAt ? a.assignedOn(formatDate(item.publishedAt)) : a.notAssigned,
          item.dueAt ? a.due(formatDate(item.dueAt)) : a.noDue,
          item.maxScore === null ? a.feedbackOnly : a.maxScore(formatScore(item.maxScore)),
        ]
          .filter(Boolean)
          .join(' · ')}
        back={{ href: '/t/assignments', label: a.back }}
        actions={<AssignmentBadge state={state} />}
      />
      {item.instructions ? (
        <section className={`${ui.card} ${ui.cardBody}`}>
          <p className="text-[15px] break-words whitespace-pre-line">{item.instructions}</p>
        </section>
      ) : null}
      <section className={`${ui.card} ${ui.cardBody}`}>
        <AttachmentManager assignmentId={item.id} attachments={item.attachments} />
      </section>
      <section className={`${ui.card} ${ui.cardBody} flex flex-col gap-4`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={ui.cardTitle}>{sb.heading}</h2>
          {item.status !== 'draft' ? (
            <span className="text-sm text-muted-foreground">
              {[
                a.submittedCount(submitted, enrolled),
                graded ? a.grading.gradedCount(graded) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          ) : null}
        </div>
        {item.status === 'draft' ? <p className={ui.hint}>{sb.draftNote}</p> : null}
        {item.roster.length === 0 ? (
          <EmptyState compact text={sb.empty} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {item.roster.map((r) => (
              <RosterItem
                key={r.studentId}
                row={r}
                assignmentId={item.id}
                maxScore={item.maxScore}
              />
            ))}
          </ul>
        )}
      </section>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
        <section className={`${ui.card} ${ui.cardBody}`}>
          <AssignmentForm
            classes={[]}
            assignment={{
              id: item.id,
              classLabel: `${item.class.code} · ${item.class.name}`,
              title: item.title,
              instructions: item.instructions,
              dueDate: item.dueAt ? toLocalDate(item.dueAt) : '',
              maxScore: item.maxScore,
              source: item.source,
              tags: item.tags,
            }}
          />
        </section>
        <div className="flex flex-col gap-6">
          {item.status !== 'draft' ? (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{a.release.heading}</h2>
              <ReleaseForm
                assignmentId={item.id}
                releasedAtText={
                  item.resultsReleasedAt ? formatDateTime(item.resultsReleasedAt) : null
                }
              />
            </section>
          ) : null}
          <section className={`${ui.card} ${ui.cardBody}`}>
            <AssignmentStatusForm assignmentId={item.id} status={item.status} />
          </section>
          {item.status === 'draft' ? (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{a.remove.heading}</h2>
              <AssignmentDeleteForm assignmentId={item.id} />
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

function RosterItem({
  row,
  assignmentId,
  maxScore,
}: {
  row: RosterRow;
  assignmentId: string;
  maxScore: number | null;
}) {
  const s = row.submission;
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          {row.name}
          {row.enrolled ? null : (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({a.formerStudent})
            </span>
          )}
        </span>
        {s ? (
          s.isLate ? (
            <Badge tone="warning" mark="!" label={sb.late} />
          ) : (
            <Badge tone="success" mark="✓" label={sb.submitted} />
          )
        ) : (
          <Badge tone="neutral" mark="○" label={sb.missing} />
        )}
      </div>
      {s ? (
        <>
          <p className="text-sm text-muted-foreground">
            {[sb.at(formatDateTime(s.submittedAt)), sb.times(s.submitCount)]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {s.note ? (
            <p className="rounded-control bg-background px-3 py-2 text-[15px] break-words whitespace-pre-line">
              {s.note}
            </p>
          ) : null}
          {s.files.length ? (
            <ul className="flex flex-col gap-1">
              {s.files.map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/submissions/files/${f.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm break-all"
                  >
                    {f.fileName}
                  </a>
                  <span className="text-sm text-muted-foreground">
                    {' '}
                    · {formatBytes(f.sizeBytes)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <GradeForm
            assignmentId={assignmentId}
            submissionId={s.id}
            maxScore={maxScore}
            score={s.score}
            feedback={s.feedback}
            graded={s.gradedAt !== null}
          />
        </>
      ) : null}
    </li>
  );
}
