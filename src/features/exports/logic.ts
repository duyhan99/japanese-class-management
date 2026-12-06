/**
 * Rows of the Teacher's CSV exports (OD-29). Pure: unit-tested. Dates are
 * written dd/MM/yyyy (OD-26), amounts as whole đồng numbers.
 */
import type { CsvCell } from '@/lib/csv';
import { vi } from '@/lib/i18n/vi';
import { formatBillingMonth, formatLocalDate } from '@/lib/time';

import { formatPhone } from '@/features/students/logic';
import type { AccountStatusView } from '@/features/accounts/logic';
import type { PaymentMethod, TuitionStatus } from '@/features/tuition/logic';

type EnrollmentStatus = keyof typeof vi.enrollments.status;
type ClassStatus = keyof typeof vi.classes.status;

const date = (d: string | null) => (d ? formatLocalDate(d) : null);
const byVi = (a: string, b: string) => a.localeCompare(b, 'vi');

export type StudentExport = {
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  status: AccountStatusView;
  activeClassCodes: string[];
};

export function studentRows(students: readonly StudentExport[]): CsvCell[][] {
  return [...students]
    .sort((a, b) => byVi(a.fullName, b.fullName))
    .map((s) => [
      s.fullName,
      s.email,
      s.phone ? formatPhone(s.phone) : null,
      date(s.dateOfBirth),
      vi.status[s.status],
      [...s.activeClassCodes].sort(byVi).join(', '),
    ]);
}

export type ClassExport = {
  code: string;
  name: string;
  status: ClassStatus;
  enrollments: {
    studentName: string;
    status: EnrollmentStatus;
    startDate: string;
    endDate: string | null;
  }[];
};

/** One row per enrollment (history included); a class without students gets one row. */
export function classRows(classes: readonly ClassExport[]): CsvCell[][] {
  const rank: Record<EnrollmentStatus, number> = { active: 0, completed: 1, withdrawn: 2 };
  return [...classes]
    .sort((a, b) => byVi(a.code, b.code))
    .flatMap((c) => {
      const head = [c.code, c.name, vi.classes.status[c.status]];
      if (c.enrollments.length === 0) return [[...head, null, null, null, null]];
      return [...c.enrollments]
        .sort(
          (a, b) =>
            rank[a.status] - rank[b.status] ||
            byVi(a.studentName, b.studentName) ||
            a.startDate.localeCompare(b.startDate),
        )
        .map((e) => [
          ...head,
          e.studentName,
          vi.enrollments.status[e.status],
          date(e.startDate),
          date(e.endDate),
        ]);
    });
}

export type TuitionExport = {
  billingMonth: string; // yyyy-MM-01
  studentName: string;
  classCode: string;
  className: string;
  amountDue: bigint;
  dueDate: string | null;
  status: TuitionStatus;
  payment: { paidOn: string; method: PaymentMethod; reference: string | null } | null;
  note: string | null;
};

export function tuitionRows(items: readonly TuitionExport[]): CsvCell[][] {
  return [...items]
    .sort((a, b) => byVi(a.classCode, b.classCode) || byVi(a.studentName, b.studentName))
    .map((t) => [
      formatBillingMonth(t.billingMonth.slice(0, 7)),
      t.studentName,
      t.classCode,
      t.className,
      t.amountDue,
      date(t.dueDate),
      vi.tuition.status[t.status],
      date(t.payment?.paidOn ?? null),
      t.payment ? vi.tuition.method[t.payment.method] : null,
      t.payment?.reference ?? null,
      t.note,
    ]);
}
