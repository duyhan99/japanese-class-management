import Link from 'next/link';

import { formatPhone } from '@/features/students/logic';
import { vi } from '@/lib/i18n/vi';
import { formatLocalDate } from '@/lib/time';

import { acceptsStudents, canDeleteEnrollment, isFull } from '../logic';
import type { PendingRequest, RosterRow } from '../queries';

import type { ClassStatus } from '@/features/classes/logic';

import { AddStudentForm } from './add-student-form';
import { EnrollmentStatusBadge } from './enrollment-status-badge';
import { RequestActions } from './request-actions';
import { DeleteEnrollmentForm, WithdrawForm } from './roster-actions';

const t = vi.enrollments;

function StudentName({ id, name, phone }: { id: string; name: string; phone: string | null }) {
  return (
    <span className="min-w-0 flex-1">
      <Link href={`/t/students/${id}`} className="block font-semibold break-words">
        {name}
      </Link>
      {phone ? (
        <span className="block text-sm text-muted-foreground">{formatPhone(phone)}</span>
      ) : null}
    </span>
  );
}

/** "Học viên trong lớp": everyone in the class, add / withdraw / delete, pending requests. */
export function ClassRoster({
  classId,
  classStatus,
  capacity,
  active,
  history,
  pending,
  options,
}: {
  classId: string;
  classStatus: ClassStatus;
  capacity: number | null;
  active: RosterRow[];
  history: RosterRow[];
  pending: PendingRequest[];
  options: { id: string; fullName: string }[];
}) {
  const open = acceptsStudents(classStatus);
  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold">{t.roster.count(active.length, capacity)}</p>

      {active.length === 0 ? (
        <p className="text-muted-foreground">{t.roster.empty}</p>
      ) : (
        <ul className="divide-y divide-border">
          {active.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-3 py-3">
              <StudentName id={r.studentId} name={r.fullName} phone={r.phone} />
              <span className="text-sm text-muted-foreground">
                {t.roster.since(formatLocalDate(r.startDate))}
              </span>
              {open ? (
                <div className="flex flex-wrap items-start gap-2">
                  <WithdrawForm enrollmentId={r.id} name={r.fullName} />
                  {canDeleteEnrollment(r) ? (
                    <DeleteEnrollmentForm enrollmentId={r.id} name={r.fullName} />
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <AddStudentForm
          classId={classId}
          options={options}
          full={isFull(capacity, active.length)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t.roster.notAccepting}</p>
      )}

      {pending.length ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="font-bold">{t.requests.pendingHeading(pending.length)}</h3>
          <ul className="divide-y divide-border">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3">
                <StudentName id={p.studentId} name={p.fullName} phone={p.phone} />
                {p.note ? <p className="text-sm">{t.requests.note(p.note)}</p> : null}
                <RequestActions requestId={p.id} name={p.fullName} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {history.length ? (
        <details className="border-t border-border pt-4">
          <summary className="cursor-pointer font-bold">{t.roster.history(history.length)}</summary>
          <ul className="mt-2 divide-y divide-border">
            {history.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 py-3">
                <StudentName id={r.studentId} name={r.fullName} phone={r.phone} />
                <span className="flex flex-col items-end gap-1 text-sm text-muted-foreground">
                  <EnrollmentStatusBadge status={r.status} />
                  <span>
                    {t.roster.period(
                      formatLocalDate(r.startDate),
                      r.endDate ? formatLocalDate(r.endDate) : '—',
                    )}
                  </span>
                  {r.withdrawReason ? <span>{r.withdrawReason}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
