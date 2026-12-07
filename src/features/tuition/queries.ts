import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import {
  addMonths,
  FEE_BASES,
  monthStart,
  PAYMENT_METHODS,
  type FeeBasis,
  type PaymentMethod,
} from './logic';

export type PaymentItem = {
  id: string;
  amount: bigint;
  paidOn: string;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  recordedAt: string;
  voidedAt: string | null;
  voidReason: string | null;
};

export type TuitionItem = {
  id: string;
  enrollmentId: string;
  enrollmentStatus: string;
  studentId: string;
  studentName: string;
  classId: string;
  classCode: string;
  className: string;
  classArchived: boolean;
  billingMonth: string; // yyyy-MM-01
  amountDue: bigint;
  feeBasis: FeeBasis;
  calcNote: string | null;
  dueDate: string | null;
  isWaived: boolean;
  waivedReason: string | null;
  payment: PaymentItem | null; // the valid one (OD-38: at most one)
  hasPayment: boolean;
  voided: PaymentItem[];
};

const money = z.union([z.number().int(), z.string().regex(/^\d+$/)]).transform((v) => BigInt(v));

const paymentRow = z.object({
  id: z.uuid(),
  amount: money,
  paid_on: z.string(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().nullable(),
  note: z.string().nullable(),
  recorded_at: z.string(),
  voided_at: z.string().nullable(),
  void_reason: z.string().nullable(),
});

const tuitionRow = z.object({
  id: z.uuid(),
  billing_month: z.string(),
  amount_due: money,
  fee_basis: z.enum(FEE_BASES),
  calc_note: z.string().nullable(),
  due_date: z.string().nullable(),
  is_waived: z.boolean(),
  waived_reason: z.string().nullable(),
  enrollment: z.object({
    id: z.uuid(),
    status: z.string(),
    student: z.object({ id: z.uuid(), full_name: z.string() }),
    class: z.object({ id: z.uuid(), code: z.string(), name: z.string(), status: z.string() }),
  }),
  payments: z.array(paymentRow),
});

const COLUMNS =
  'id, billing_month, amount_due, fee_basis, calc_note, due_date, is_waived, waived_reason, enrollment:enrollments(id, status, student:students(id, full_name), class:classes(id, code, name, status)), payments(id, amount, paid_on, method, reference, note, recorded_at, voided_at, void_reason)';

const toPayment = (p: z.infer<typeof paymentRow>): PaymentItem => ({
  id: p.id,
  amount: p.amount,
  paidOn: p.paid_on,
  method: p.method,
  reference: p.reference,
  note: p.note,
  recordedAt: p.recorded_at,
  voidedAt: p.voided_at,
  voidReason: p.void_reason,
});

function toItem(r: z.infer<typeof tuitionRow>): TuitionItem {
  const sorted = [...r.payments].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
  const valid = sorted.find((p) => p.voided_at === null);
  return {
    id: r.id,
    enrollmentId: r.enrollment.id,
    enrollmentStatus: r.enrollment.status,
    studentId: r.enrollment.student.id,
    studentName: r.enrollment.student.full_name,
    classId: r.enrollment.class.id,
    classCode: r.enrollment.class.code,
    className: r.enrollment.class.name,
    classArchived: r.enrollment.class.status === 'archived',
    billingMonth: r.billing_month,
    amountDue: r.amount_due,
    feeBasis: r.fee_basis,
    calcNote: r.calc_note,
    dueDate: r.due_date,
    isWaived: r.is_waived,
    waivedReason: r.waived_reason,
    payment: valid ? toPayment(valid) : null,
    hasPayment: valid !== undefined,
    voided: sorted.filter((p) => p.voided_at !== null).map(toPayment),
  };
}

function parse(data: unknown): TuitionItem[] {
  const rows = checkParse('parse', z.array(tuitionRow), data ?? []);
  if (!rows.success) return [];
  return rows.data
    .map(toItem)
    .sort(
      (a, b) =>
        a.billingMonth.localeCompare(b.billingMonth) ||
        a.classCode.localeCompare(b.classCode) ||
        a.studentName.localeCompare(b.studentName, 'vi'),
    );
}

/** Every record of one month (`yyyy-MM`), teacher only (RLS). */
export async function listMonth(month: string): Promise<TuitionItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('monthly_tuitions')
    .select(COLUMNS)
    .eq('billing_month', monthStart(month));
  return parse(data);
}

/** Not waived, not paid, month already started: candidates for "Đang nợ". */
export async function listUnsettled(currentMonth: string): Promise<TuitionItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('monthly_tuitions')
    .select(COLUMNS)
    .eq('is_waived', false)
    .gt('amount_due', 0)
    .lte('billing_month', monthStart(currentMonth));
  return parse(data).filter((t) => t.payment === null);
}

/** Tuition due day (OD-23). */
export async function getDueDay(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('app_settings')
    .select('tuition_due_day')
    .eq('id', 1)
    .maybeSingle();
  const row = checkParse('getDueDay', z.object({ tuition_due_day: z.number().int() }), data);
  return row.success ? row.data.tuition_due_day : 10;
}

export type EnrollmentOption = { id: string; label: string; active: boolean };

/** Enrollments covering the month that have no record yet (single create). */
/** Enrollments billable in `month`; the caller removes those already billed (same round). */
export async function enrollmentOptions(month: string): Promise<EnrollmentOption[]> {
  const supabase = await createClient();
  const first = monthStart(month);
  const nextFirst = monthStart(addMonths(month, 1));
  const { data } = await supabase
    .from('enrollments')
    .select('id, status, end_date, student:students(full_name), class:classes(code, status)')
    .lt('start_date', nextFirst)
    .or(`end_date.is.null,end_date.gte.${first}`);
  const rows = checkParse(
    'enrollmentOptions',
    z.array(
      z.object({
        id: z.uuid(),
        status: z.string(),
        student: z.object({ full_name: z.string() }),
        class: z.object({ code: z.string(), status: z.string() }),
      }),
    ),
    data ?? [],
  );
  if (!rows.success) return [];
  return rows.data
    .filter((r) => r.class.status !== 'archived')
    .map((r) => ({
      id: r.id,
      label: `${r.student.full_name} – ${r.class.code}`,
      active: r.status === 'active',
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
}
