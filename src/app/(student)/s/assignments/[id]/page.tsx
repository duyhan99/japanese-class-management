import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { Badge } from '@/components/shared/badge';
import { Icon } from '@/components/shared/icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { AttachmentLink } from '@/features/assignments/components/attachment-link';
import { SubmissionForm } from '@/features/assignments/components/submission-form';
import { assignmentState, formatScore } from '@/features/assignments/logic';
import { getMyAssignment } from '@/features/assignments/queries';
import { formatBytes } from '@/features/materials/logic';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, formatDateTime, nowMs } from '@/lib/time';

const t = vi.student.assignments;

/** Student: one assignment, their submission and the (re)submit form (OD-11). */
export default async function StudentAssignmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [user, a] = await Promise.all([requireRole('student'), getMyAssignment(id)]);
  if (!a) notFound();
  const state = assignmentState(a, nowMs());
  const sub = a.submission;
  return (
    <>
      <StudentHeader
        eyebrow={`${a.classCode} · ${a.className}`}
        ja={vi.ja.assignments}
        title={a.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <Link href="/s/assignments" className="inline-flex items-center gap-1 self-start text-sm">
        <Icon name="chevronLeft" size={16} />
        {t.back}
      </Link>
      <section className={`${ui.card} ${ui.cardBody} flex flex-col gap-3`}>
        <p className="font-semibold">{a.dueAt ? t.due(formatDate(a.dueAt)) : t.noDue}</p>
        {a.instructions ? (
          <p className="text-[15px] break-words whitespace-pre-line">{a.instructions}</p>
        ) : null}
        {a.attachments.length ? (
          <div className="flex flex-col gap-2">
            <h2 className="font-bold">{t.exercise}</h2>
            {a.status === 'published' ? <p className={ui.hint}>{t.exerciseHint}</p> : null}
            <ul className="flex flex-col gap-2">
              {a.attachments.map((x) => (
                <li key={x.id} className={ui.row}>
                  <AttachmentLink item={x} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {state === 'overdue' && !sub ? <p className="text-sm text-warning">{t.overdue}</p> : null}
        {state === 'closed' ? (
          <p className="text-sm text-muted-foreground">{t.closedNote}</p>
        ) : null}
      </section>
      {sub && (sub.score !== null || sub.feedback) ? (
        <section
          aria-labelledby="result"
          className="flex flex-col gap-2 rounded-card bg-brand-soft p-5 shadow-sticker"
        >
          <h2 id="result" className="font-bold text-brand-ink">
            {t.result}
          </h2>
          {sub.score !== null && a.maxScore !== null ? (
            <p className="text-2xl font-bold text-brand-ink">
              {t.score(formatScore(sub.score), formatScore(a.maxScore))}
            </p>
          ) : null}
          {sub.feedback ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold">{t.feedback}</p>
              <p className="text-[15px] break-words whitespace-pre-line">{sub.feedback}</p>
            </div>
          ) : null}
        </section>
      ) : null}
      {sub ? (
        <section className={`${ui.card} ${ui.cardBody} flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{t.submittedAt(formatDateTime(sub.submittedAt))}</p>
            {sub.isLate ? (
              <Badge tone="warning" mark="!" label={t.late} />
            ) : (
              <Badge tone="success" mark="✓" label={t.onTime} />
            )}
          </div>
          {sub.note ? (
            <p className="rounded-control bg-background px-3 py-2 text-[15px] break-words whitespace-pre-line">
              {sub.note}
            </p>
          ) : null}
          {sub.files.length ? (
            <ul className="flex flex-col gap-1">
              {sub.files.map((f) => (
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
        </section>
      ) : null}
      {sub?.isGraded && a.status === 'published' ? (
        <p className="text-sm text-muted-foreground">{t.grading}</p>
      ) : null}
      {a.status === 'published' && !sub?.isGraded ? (
        <section className={`${ui.card} ${ui.cardBody}`}>
          <SubmissionForm
            assignmentId={a.id}
            existing={
              sub
                ? sub.files.map((f) => ({
                    path: f.path,
                    fileName: f.fileName,
                    sizeBytes: f.sizeBytes,
                  }))
                : null
            }
            note={sub?.note ?? null}
          />
        </section>
      ) : null}
    </>
  );
}
