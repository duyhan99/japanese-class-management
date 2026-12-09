'use server';

import { revalidatePath } from 'next/cache';

import { isLocalDate } from '@/features/classes/logic';
import { getActiveTeacher } from '@/lib/auth/session';
import { formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';
import { currentBillingMonth, todayLocalDate } from '@/lib/time';

import {
  cleanText,
  MAX_REASON_LENGTH,
  MAX_REFERENCE_LENGTH,
  monthAllowed,
  monthStart,
  parseAmount,
  PAYMENT_METHODS,
  type GenerateResult,
  type PaymentMethod,
} from './logic';
import { uuidSchema } from './schemas';
import { bankName, isValidAccount, isValidHolder, normalizeHolder } from './vietqr';

/**
 * Monthly tuition and payments (Phase 7). Teacher only: every write is a
 * SECURITY DEFINER function that checks the teacher, OD-38 (full payment,
 * one valid payment), append-only payments and archived classes. These
 * actions validate first so the teacher gets a clear message.
 */

const t = vi.tuition;
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };

function refresh() {
  revalidatePath('/t', 'layout');
}

const DB_MESSAGES: Record<string, string> = {
  JC010: t.errors.noFee,
  JC011: t.errors.paid,
  JC012: t.errors.waived,
  '23505': t.errors.duplicate,
  '23514': t.errors.amount,
  '55000': t.errors.readOnly,
  P0002: t.errors.notFound,
  '42501': vi.accounts.actions.notAllowed,
};

/** Database error → message; 22023 (bad input / wrong state) depends on the action. */
function dbError(code: string | undefined, invalid: string = vi.common.genericError): FormState {
  if (code === '22023') return { ok: false, message: invalid };
  return { ok: false, message: (code && DB_MESSAGES[code]) || vi.common.genericError };
}

function reasonOf(raw: string | undefined, required: boolean): string | null | 'invalid' {
  const r = cleanText(raw ?? '', MAX_REASON_LENGTH);
  if (r === 'invalid' || (required && r === null)) return 'invalid';
  return r;
}

// ---------------------------------------------------------------------------
// Generation with preview (OD-02, AC7.1)
// ---------------------------------------------------------------------------

export type GenerateRow = {
  enrollmentId: string;
  student: string;
  classCode: string;
  amount: string | null;
  note: string | null;
  result: GenerateResult;
};
export type GenerateState = FormState & {
  preview?: { month: string; classId: string; rows: GenerateRow[] };
};

type RpcRow = {
  enrollment_id: string;
  student_name: string;
  class_code: string;
  amount_due: number | null;
  fee_basis: 'class_fee' | 'prorated' | 'manual';
  calc_note: string | null;
  result: GenerateResult;
};

async function generateImpl(formData: FormData): Promise<GenerateState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, ['month', 'classId']);
  const month = values.month ?? '';
  if (!monthAllowed(month, currentBillingMonth()))
    return { ok: false, message: t.errors.month, values };
  const classId = values.classId ? uuidSchema.safeParse(values.classId) : null;
  if (classId && !classId.success) return notAllowed;

  const create = formText(formData, 'mode') === 'create';
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('generate_monthly_tuition', {
    p_billing_month: monthStart(month),
    p_class_id: classId?.data ?? null,
    p_dry_run: !create,
  });
  if (error) return { ...dbError(error.code, t.errors.month), values };
  const rows: GenerateRow[] = ((data ?? []) as RpcRow[]).map((r) => ({
    enrollmentId: r.enrollment_id,
    student: r.student_name,
    classCode: r.class_code,
    amount: r.amount_due === null ? null : formatVnd(r.amount_due),
    note: r.fee_basis === 'prorated' ? t.basis.prorated(r.calc_note) : null,
    result: r.result,
  }));
  const count = (k: GenerateResult) => rows.filter((r) => r.result === k).length;
  if (!create) {
    return {
      ok: true,
      message: rows.length
        ? t.generate.previewSummary(count('created'), count('exists'), count('no_fee'))
        : t.generate.none,
      values,
      preview: { month, classId: classId?.data ?? '', rows },
    };
  }
  refresh();
  return { ok: true, message: t.generate.done(count('created')), values };
}

// ---------------------------------------------------------------------------
// One record (OD-01: amount typed by the teacher, or the suggestion)
// ---------------------------------------------------------------------------

async function createImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, ['month', 'enrollmentId', 'amount', 'note']);
  const month = values.month ?? '';
  if (!monthAllowed(month, currentBillingMonth()))
    return { ok: false, message: t.errors.month, values };
  const errs: Record<string, string> = {};
  const enrollment = uuidSchema.safeParse(values.enrollmentId);
  if (!enrollment.success) errs.enrollmentId = t.errors.enrollment;
  const amount = parseAmount(values.amount ?? '');
  if (amount === 'invalid') errs.amount = t.errors.amount;
  const note = cleanText(values.note ?? '', MAX_REASON_LENGTH);
  if (note === 'invalid') errs.note = t.errors.note;
  if (Object.keys(errs).length || !enrollment.success || amount === 'invalid' || note === 'invalid')
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc('create_monthly_tuition', {
    p_enrollment_id: enrollment.data,
    p_billing_month: monthStart(month),
    p_amount: amount === null ? null : Number(amount),
    p_note: note,
  });
  if (error) return { ...dbError(error.code, t.errors.outsideEnrollment), values };
  refresh();
  return { ok: true, message: t.add.done };
}

// ---------------------------------------------------------------------------
// Payment (OD-38: the amount due, in full) and void (AC7.5)
// ---------------------------------------------------------------------------

async function payImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('tuitionId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, ['paidOn', 'method', 'reference', 'note']);
  const errs: Record<string, string> = {};
  const paidOn = (values.paidOn ?? '').trim();
  if (!isLocalDate(paidOn)) errs.paidOn = t.errors.date;
  else if (paidOn > todayLocalDate()) errs.paidOn = t.errors.futureDate;
  const method = values.method ?? '';
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) errs.method = t.errors.method;
  const reference = cleanText(values.reference ?? '', MAX_REFERENCE_LENGTH);
  if (reference === 'invalid') errs.reference = t.errors.reference;
  const note = cleanText(values.note ?? '', MAX_REASON_LENGTH);
  if (note === 'invalid') errs.note = t.errors.note;
  if (Object.keys(errs).length || reference === 'invalid' || note === 'invalid')
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc('record_payment', {
    p_tuition_id: id.data,
    p_paid_on: paidOn,
    p_method: method as PaymentMethod,
    p_reference: reference,
    p_note: note,
  });
  if (error) return { ...dbError(error.code, t.errors.nothingToPay), values };
  refresh();
  return { ok: true, message: t.pay.done };
}

async function voidImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('paymentId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, ['reason']);
  const reason = reasonOf(values.reason, true);
  if (reason === 'invalid' || reason === null)
    return { ok: false, message: null, fieldErrors: { reason: t.errors.reason }, values };
  const supabase = await createClient();
  const { error } = await supabase.rpc('void_payment', { p_payment_id: id.data, p_reason: reason });
  if (error) return { ...dbError(error.code, t.errors.reason), values };
  refresh();
  return { ok: true, message: t.void.done };
}

// ---------------------------------------------------------------------------
// Adjust (OD-01, OD-05, OD-24) and waive
// ---------------------------------------------------------------------------

async function adjustImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('tuitionId'));
  if (!id.success) return notAllowed;
  const billingMonth = formText(formData, 'billingMonth');
  const values = submittedValues(formData, ['amount', 'dueDate', 'reason']);
  const errs: Record<string, string> = {};
  const amount = parseAmount(values.amount ?? '');
  if (amount === null || amount === 'invalid') errs.amount = t.errors.amount;
  const dueDate = (values.dueDate ?? '').trim();
  if (dueDate && !isLocalDate(dueDate)) errs.dueDate = t.errors.date;
  else if (dueDate && isLocalDate(billingMonth) && dueDate < billingMonth)
    errs.dueDate = t.errors.dueBeforeMonth;
  const reason = reasonOf(values.reason, true);
  if (reason === 'invalid') errs.reason = t.errors.reason;
  if (Object.keys(errs).length || amount === null || amount === 'invalid' || reason === 'invalid')
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc('adjust_tuition', {
    p_tuition_id: id.data,
    p_amount: Number(amount),
    p_due_date: dueDate || null,
    p_reason: reason,
  });
  if (error) return { ...dbError(error.code, t.errors.reason), values };
  refresh();
  return { ok: true, message: t.adjust.done };
}

async function waiveImpl(formData: FormData, undo: boolean): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('tuitionId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, ['reason']);
  const reason = reasonOf(values.reason, true);
  if (reason === 'invalid' || reason === null)
    return { ok: false, message: null, fieldErrors: { reason: t.errors.reason }, values };
  const supabase = await createClient();
  const { error } = await supabase.rpc(undo ? 'unwaive_tuition' : 'waive_tuition', {
    p_tuition_id: id.data,
    p_reason: reason,
  });
  if (error) return { ...dbError(error.code, t.errors.reason), values };
  refresh();
  return { ok: true, message: undo ? t.waive.undone : t.waive.done };
}

async function dueDayImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, ['day']);
  const raw = (values.day ?? '').trim();
  const day = /^\d{1,2}$/.test(raw) ? Number(raw) : NaN;
  if (!(day >= 1 && day <= 28))
    return { ok: false, message: null, fieldErrors: { day: t.settings.invalid }, values };
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_tuition_due_day', { p_day: day });
  if (error) return { ...dbError(error.code, t.settings.invalid), values };
  refresh();
  return { ok: true, message: t.settings.saved };
}

async function bankImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const b = t.bank;
  const supabase = await createClient();
  if (formText(formData, 'intent') === 'clear') {
    const { error } = await supabase.rpc('set_bank_account', {
      p_bin: null,
      p_account: null,
      p_holder: null,
    });
    if (error) return dbError(error.code);
    refresh();
    return { ok: true, message: b.cleared };
  }
  const values = submittedValues(formData, ['bin', 'account', 'holder']);
  const bin = (values.bin ?? '').trim();
  const account = (values.account ?? '').replace(/\s+/g, '');
  const holder = normalizeHolder(values.holder ?? '');
  const fieldErrors: Record<string, string> = {};
  if (!bankName(bin)) fieldErrors.bin = b.errors.bank;
  if (!isValidAccount(account)) fieldErrors.account = b.errors.account;
  if (!isValidHolder(holder)) fieldErrors.holder = b.errors.holder;
  if (Object.keys(fieldErrors).length > 0) return { ok: false, message: null, fieldErrors, values };
  const { error } = await supabase.rpc('set_bank_account', {
    p_bin: bin,
    p_account: account,
    p_holder: holder,
  });
  if (error) return { ...dbError(error.code, b.errors.account), values };
  refresh();
  return { ok: true, message: b.saved };
}

/** OD-41: bank account for the tuition QR codes (save, or clear with intent=clear). */
export async function setBankAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('setBankAccount', generic, () => bankImpl(formData));
}

export async function generateTuition(
  _prev: GenerateState,
  formData: FormData,
): Promise<GenerateState> {
  return runSafely<GenerateState>('generateTuition', generic, () => generateImpl(formData));
}
export async function createTuition(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('createTuition', generic, () => createImpl(formData));
}
export async function recordPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('recordPayment', generic, () => payImpl(formData));
}
export async function voidPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('voidPayment', generic, () => voidImpl(formData));
}
export async function adjustTuition(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('adjustTuition', generic, () => adjustImpl(formData));
}
export async function waiveTuition(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('waiveTuition', generic, () => waiveImpl(formData, false));
}
export async function unwaiveTuition(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('unwaiveTuition', generic, () => waiveImpl(formData, true));
}
export async function setDueDay(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('setDueDay', generic, () => dueDayImpl(formData));
}
