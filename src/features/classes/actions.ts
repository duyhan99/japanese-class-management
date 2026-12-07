'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getActiveTeacher } from '@/lib/auth/session';
import { fieldErrors, formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import {
  canTransition,
  endBeforeStart,
  isLocalDate,
  parseMonthlyFee,
  type ClassStatus,
} from './logic';

import { CLASS_FIELDS, classFormSchema, classIdSchema, classStatusSchema } from './schemas';

/**
 * Classes (Phase 3b, OD-07, OD-34). Teacher only (RLS). The database enforces
 * the lifecycle and the archived read-only rule (classes_guard); these actions
 * check first so the teacher gets a clear message.
 */

const LIST = '/t/classes';
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.classes.errors;

type Supabase = Awaited<ReturnType<typeof createClient>>;

function parse(formData: FormData) {
  return classFormSchema.safeParse(
    Object.fromEntries(CLASS_FIELDS.map((k) => [k, formText(formData, k)])),
  );
}

/**
 * Field errors for a failed parse. Zod skips the date-order check when another
 * field already failed, so it is added here: every problem shows at once.
 */
function errorsOf(formData: FormData, error: Parameters<typeof fieldErrors>[0]) {
  const errs = fieldErrors(error);
  const start = formText(formData, 'startDate').trim();
  const end = formText(formData, 'endDate').trim();
  if (
    !errs.endDate &&
    !errs.startDate &&
    isLocalDate(start) &&
    isLocalDate(end) &&
    endBeforeStart(start, end)
  )
    errs.endDate = e.endBeforeStart;
  return errs;
}

/** A newly chosen location must be active; keeping the current one is always fine. */
async function locationUsable(
  supabase: Supabase,
  locationId: string | null,
  currentId: string | null,
): Promise<boolean> {
  if (!locationId || locationId === currentId) return true;
  const { data } = await supabase
    .from('locations')
    .select('is_active')
    .eq('id', locationId)
    .maybeSingle();
  return (data as { is_active: boolean } | null)?.is_active === true;
}

function columns(v: NonNullable<ReturnType<typeof classFormSchema.safeParse>['data']>) {
  return {
    code: v.code,
    name: v.name,
    level: v.level,
    description: v.description,
    capacity: v.capacity,
    start_date: v.startDate,
    end_date: v.endDate,
    default_location_id: v.locationId,
    meeting_url: v.meetingUrl,
  };
}

async function createClassImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, CLASS_FIELDS);
  const parsed = parse(formData);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: errorsOf(formData, parsed.error), values };
  const supabase = await createClient();
  if (!(await locationUsable(supabase, parsed.data.locationId, null)))
    return { ok: false, message: null, fieldErrors: { locationId: e.location }, values };

  const { data, error } = await supabase
    .from('classes')
    .insert(columns(parsed.data))
    .select('id')
    .single();
  if (error || !data) {
    if (error?.code === '23505')
      return { ok: false, message: null, fieldErrors: { code: e.codeTaken }, values };
    return { ...generic, values };
  }
  revalidatePath(LIST, 'layout');
  redirect(`${LIST}/${(data as { id: string }).id}`);
}

async function updateClassImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = classIdSchema.safeParse(formData.get('classId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, CLASS_FIELDS);
  const parsed = parse(formData);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: errorsOf(formData, parsed.error), values };

  const supabase = await createClient();
  const { data: current } = await supabase
    .from('classes')
    .select('status, default_location_id')
    .eq('id', id.data)
    .maybeSingle();
  const cur = current as { status: ClassStatus; default_location_id: string | null } | null;
  if (!cur) return { ok: false, message: e.notFound };
  if (cur.status === 'archived') return { ok: false, message: e.readOnly };
  if (!(await locationUsable(supabase, parsed.data.locationId, cur.default_location_id)))
    return { ok: false, message: null, fieldErrors: { locationId: e.location }, values };

  const { error } = await supabase.from('classes').update(columns(parsed.data)).eq('id', id.data);
  if (error) {
    if (error.code === '23505')
      return { ok: false, message: null, fieldErrors: { code: e.codeTaken }, values };
    if (error.code === '55000') return { ok: false, message: e.readOnly };
    return { ...generic, values };
  }
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.classes.form.saved };
}

async function setClassStatusImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = classIdSchema.safeParse(formData.get('classId'));
  const from = classStatusSchema.safeParse(formData.get('from'));
  const to = classStatusSchema.safeParse(formData.get('to'));
  if (!id.success || !from.success || !to.success) return notAllowed;
  if (!canTransition(from.data, to.data)) return { ok: false, message: e.transition };

  const supabase = await createClient();
  // Only from the status the teacher saw: a stale page changes nothing.
  const { data, error } = await supabase
    .from('classes')
    .update({ status: to.data })
    .eq('id', id.data)
    .eq('status', from.data)
    .select('id');
  if (error) {
    if (error.code === '55000') return { ok: false, message: e.readOnly };
    return { ok: false, message: e.transition };
  }
  if (!data?.length) return { ok: false, message: e.transition };
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.classes.lifecycle.changed(vi.classes.status[to.data]) };
}

/** Draft classes only (RLS policy classes_delete_draft_teacher enforces it). */
async function deleteDraftClassImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = classIdSchema.safeParse(formData.get('classId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('classes')
    .delete()
    .eq('id', id.data)
    .eq('status', 'draft')
    .select('id');
  if (error || !data?.length) return { ok: false, message: vi.classes.lifecycle.deleteFailed };
  revalidatePath(LIST, 'layout');
  redirect(LIST);
}

// ---------------------------------------------------------------------------
// Fees (Phase 3c). Append-only history; teacher only (OD-36).
// ---------------------------------------------------------------------------

const FEE_FIELDS = ['amount', 'effectiveFrom', 'note'] as const;

async function addClassFeeImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = classIdSchema.safeParse(formData.get('classId'));
  if (!id.success) return notAllowed;
  const fe = vi.classes.fees.errors;
  const values = submittedValues(formData, FEE_FIELDS);
  const amount = parseMonthlyFee(formText(formData, 'amount'));
  const effectiveFrom = formText(formData, 'effectiveFrom').trim();
  const note = formText(formData, 'note').trim();
  const errs: Record<string, string> = {};
  if (amount === 'invalid') errs.amount = fe.amount;
  if (!isLocalDate(effectiveFrom)) errs.effectiveFrom = fe.date;
  if (note.length > 500) errs.note = fe.note;
  if (Object.keys(errs).length || amount === 'invalid')
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  const { error } = await supabase.from('class_fees').insert({
    class_id: id.data,
    // bigint → decimal string: PostgREST casts it to bigint exactly.
    monthly_fee: amount.toString(),
    effective_from: effectiveFrom,
    note: note || null,
  });
  if (error) {
    if (error.code === '23505')
      return { ok: false, message: null, fieldErrors: { effectiveFrom: fe.dateTaken }, values };
    if (error.code === '55000') return { ok: false, message: vi.classes.fees.readOnly };
    return { ...generic, values };
  }
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.classes.fees.added };
}

async function deleteClassFeeImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = classIdSchema.safeParse(formData.get('feeId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  // RLS allows deleting only fees that are not in force yet.
  const { data, error } = await supabase.from('class_fees').delete().eq('id', id.data).select('id');
  if (error || !data?.length) return { ok: false, message: vi.classes.fees.errors.deleteFailed };
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.classes.fees.deleted };
}

export async function addClassFee(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('addClassFee', generic, () => addClassFeeImpl(formData));
}

export async function deleteClassFee(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteClassFee', generic, () => deleteClassFeeImpl(formData));
}

export async function createClass(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('createClass', generic, () => createClassImpl(formData));
}

export async function updateClass(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('updateClass', generic, () => updateClassImpl(formData));
}

export async function setClassStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('setClassStatus', generic, () => setClassStatusImpl(formData));
}

export async function deleteDraftClass(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteDraftClass', generic, () => deleteDraftClassImpl(formData));
}
