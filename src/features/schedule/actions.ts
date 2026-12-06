'use server';

import { revalidatePath } from 'next/cache';

import { isLocalDate } from '@/features/classes/logic';
import { getActiveTeacher } from '@/lib/auth/session';
import { formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime, formatLocalDate, formatTime, zonedToInstant } from '@/lib/time';

import {
  checkTimeRange,
  cleanText,
  countResults,
  MAX_REASON_LENGTH,
  MAX_TOPIC_LENGTH,
  rangeOk,
  WEEKDAYS,
  type GenerateResult,
} from './logic';
import { findOverlap } from './queries';
import { uuidSchema } from './schemas';

/**
 * Weekly slots and lesson sessions (Phase 5). Teacher only (RLS). The
 * database enforces times, OD-33 (no overlap, 23P01), closed/archived classes
 * (55000) and cancelled sessions being final; these actions check first so
 * the teacher gets a clear message.
 */

const s = vi.schedule;
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };

type Supabase = Awaited<ReturnType<typeof createClient>>;

function refresh() {
  revalidatePath('/t', 'layout');
}

function dbError(code: string | undefined): FormState {
  if (code === '55000') return { ok: false, message: s.errors.readOnly };
  if (code === '23514') return { ok: false, message: s.errors.times };
  return generic;
}

async function overlapMessage(startIso: string, endIso: string, exceptId: string | null) {
  const o = await findOverlap(startIso, endIso, exceptId);
  return o
    ? s.errors.overlapWith(o.classCode, formatDateTime(o.startAt), formatTime(o.endAt))
    : s.errors.overlap;
}

async function locationActive(supabase: Supabase, id: string, currentId: string | null) {
  if (id === currentId) return true;
  const { data } = await supabase.from('locations').select('is_active').eq('id', id).maybeSingle();
  return (data as { is_active: boolean } | null)?.is_active === true;
}

// ---------------------------------------------------------------------------
// Weekly slots
// ---------------------------------------------------------------------------

const SLOT_FIELDS = [
  'weekday',
  'startTime',
  'endTime',
  'locationId',
  'effectiveFrom',
  'effectiveTo',
] as const;

async function addSlotImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const classId = uuidSchema.safeParse(formData.get('classId'));
  if (!classId.success) return notAllowed;
  const values = submittedValues(formData, SLOT_FIELDS);
  const errs: Record<string, string> = {};
  const weekday = Number(values.weekday);
  if (!WEEKDAYS.includes(weekday as (typeof WEEKDAYS)[number])) errs.weekday = s.errors.weekday;
  const t = checkTimeRange(values.startTime ?? '', values.endTime ?? '');
  if (t === 'start') errs.startTime = s.errors.time;
  else if (t === 'end') errs.endTime = s.errors.time;
  else if (t) errs.endTime = s.errors[t];
  const loc = uuidSchema.safeParse(values.locationId);
  if (!loc.success) errs.locationId = s.errors.location;
  const from = (values.effectiveFrom ?? '').trim();
  const to = (values.effectiveTo ?? '').trim();
  if (!isLocalDate(from)) errs.effectiveFrom = s.errors.date;
  if (to && !isLocalDate(to)) errs.effectiveTo = s.errors.date;
  else if (to && isLocalDate(from) && to < from) errs.effectiveTo = s.errors.rangeOrder;
  if (Object.keys(errs).length || !loc.success)
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  if (!(await locationActive(supabase, loc.data, null)))
    return { ok: false, message: null, fieldErrors: { locationId: s.errors.location }, values };
  const { error } = await supabase.from('class_schedules').insert({
    class_id: classId.data,
    weekday,
    start_time: values.startTime,
    end_time: values.endTime,
    location_id: loc.data,
    effective_from: from,
    effective_to: to || null,
  });
  if (error) return { ...dbError(error.code), values };
  refresh();
  return { ok: true, message: s.slots.added };
}

async function endSlotImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('slotId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase
    .from('class_schedules')
    .update({ is_active: false })
    .eq('id', id.data);
  if (error) return dbError(error.code);
  refresh();
  return { ok: true, message: s.slots.ended };
}

// ---------------------------------------------------------------------------
// Generation with preview (BR-SCH-07, AC5.1)
// ---------------------------------------------------------------------------

export type GenerateRow = { date: string; time: string; result: GenerateResult };
export type GenerateState = FormState & {
  preview?: { from: string; to: string; rows: GenerateRow[] };
};

const generateRow = (r: {
  occurrence_date: string;
  start_at: string;
  end_at: string;
  result: GenerateResult;
}): GenerateRow => ({
  date: formatLocalDate(r.occurrence_date),
  time: `${formatTime(r.start_at)}–${formatTime(r.end_at)}`,
  result: r.result,
});

async function generateImpl(formData: FormData): Promise<GenerateState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const classId = uuidSchema.safeParse(formData.get('classId'));
  if (!classId.success) return notAllowed;
  const values = submittedValues(formData, ['from', 'to']);
  const from = (values.from ?? '').trim();
  const to = (values.to ?? '').trim();
  const errs: Record<string, string> = {};
  if (!isLocalDate(from)) errs.from = s.errors.date;
  if (!isLocalDate(to)) errs.to = s.errors.date;
  else if (isLocalDate(from) && !rangeOk(from, to)) errs.to = s.errors.range;
  if (Object.keys(errs).length) return { ok: false, message: null, fieldErrors: errs, values };

  const create = formText(formData, 'mode') === 'create';
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('generate_sessions', {
    p_class_id: classId.data,
    p_from: from,
    p_to: to,
    p_dry_run: !create,
  });
  if (error) return { ...dbError(error.code), values };
  const rows = ((data ?? []) as Parameters<typeof generateRow>[0][]).map(generateRow);
  const c = countResults(rows);
  if (!create) {
    return {
      ok: true,
      message: rows.length
        ? s.generate.previewSummary(c.created, c.exists, c.conflict)
        : s.generate.none,
      values,
      preview: { from, to, rows },
    };
  }
  refresh();
  return { ok: true, message: s.generate.done(c.created, c.conflict), values };
}

// ---------------------------------------------------------------------------
// One session: add (flexible, OD-09), reschedule, cancel, delete
// ---------------------------------------------------------------------------

const SESSION_FIELDS = ['date', 'startTime', 'endTime', 'locationId', 'topic'] as const;

function parseSession(formData: FormData) {
  const values = submittedValues(formData, SESSION_FIELDS);
  const errs: Record<string, string> = {};
  const date = (values.date ?? '').trim();
  if (!isLocalDate(date)) errs.date = s.errors.date;
  const t = checkTimeRange(values.startTime ?? '', values.endTime ?? '');
  if (t === 'start') errs.startTime = s.errors.time;
  else if (t === 'end') errs.endTime = s.errors.time;
  else if (t) errs.endTime = s.errors[t];
  const loc = uuidSchema.safeParse(values.locationId);
  if (!loc.success) errs.locationId = s.errors.location;
  const topic = cleanText(values.topic ?? '', MAX_TOPIC_LENGTH);
  if (topic === 'invalid') errs.topic = s.errors.topic;
  if (Object.keys(errs).length || !loc.success || topic === 'invalid')
    return { ok: false as const, state: { ok: false, message: null, fieldErrors: errs, values } };
  return {
    ok: true as const,
    values,
    row: {
      start_at: zonedToInstant(date, values.startTime!).toISOString(),
      end_at: zonedToInstant(date, values.endTime!).toISOString(),
      location_id: loc.data,
      topic,
    },
  };
}

async function addSessionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const classId = uuidSchema.safeParse(formData.get('classId'));
  if (!classId.success) return notAllowed;
  const p = parseSession(formData);
  if (!p.ok) return p.state;
  const supabase = await createClient();
  if (!(await locationActive(supabase, p.row.location_id, null)))
    return {
      ok: false,
      message: null,
      fieldErrors: { locationId: s.errors.location },
      values: p.values,
    };
  const { error } = await supabase
    .from('lesson_sessions')
    .insert({ class_id: classId.data, ...p.row });
  if (error) {
    if (error.code === '23P01')
      return {
        ok: false,
        message: await overlapMessage(p.row.start_at, p.row.end_at, null),
        values: p.values,
      };
    return { ...dbError(error.code), values: p.values };
  }
  refresh();
  return { ok: true, message: s.session.added };
}

async function updateSessionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('sessionId'));
  if (!id.success) return notAllowed;
  const p = parseSession(formData);
  if (!p.ok) return p.state;
  const supabase = await createClient();
  const { data: cur } = await supabase
    .from('lesson_sessions')
    .select('location_id, status')
    .eq('id', id.data)
    .maybeSingle();
  const current = cur as { location_id: string; status: string } | null;
  if (!current) return { ok: false, message: s.errors.notFound };
  if (current.status === 'cancelled') return { ok: false, message: s.errors.cancelled };
  if (!(await locationActive(supabase, p.row.location_id, current.location_id)))
    return {
      ok: false,
      message: null,
      fieldErrors: { locationId: s.errors.location },
      values: p.values,
    };
  const { error } = await supabase.from('lesson_sessions').update(p.row).eq('id', id.data);
  if (error) {
    if (error.code === '23P01')
      return {
        ok: false,
        message: await overlapMessage(p.row.start_at, p.row.end_at, id.data),
        values: p.values,
      };
    return { ...dbError(error.code), values: p.values };
  }
  refresh();
  return { ok: true, message: s.session.saved };
}

async function cancelSessionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('sessionId'));
  if (!id.success) return notAllowed;
  const reason = cleanText(formText(formData, 'reason'), MAX_REASON_LENGTH);
  if (reason === null || reason === 'invalid')
    return { ok: false, message: null, fieldErrors: { reason: s.errors.reason } };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('lesson_sessions')
    .update({ status: 'cancelled', cancel_reason: reason })
    .eq('id', id.data)
    .eq('status', 'scheduled')
    .select('id');
  if (error) return dbError(error.code);
  if (!data?.length) return { ok: false, message: s.errors.cancelled };
  refresh();
  return { ok: true, message: s.session.cancelled };
}

async function deleteSessionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('sessionId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  // RLS: only a scheduled session that has not started yet.
  const { data, error } = await supabase
    .from('lesson_sessions')
    .delete()
    .eq('id', id.data)
    .select('id');
  if (error || !data?.length) return { ok: false, message: s.errors.deleteFailed };
  refresh();
  return { ok: true, message: s.session.deleted };
}

// ---------------------------------------------------------------------------
// Bulk cancel by date range (E-14)
// ---------------------------------------------------------------------------

async function bulkCancelImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, ['from', 'to', 'reason', 'classId']);
  const from = (values.from ?? '').trim();
  const to = (values.to ?? '').trim();
  const errs: Record<string, string> = {};
  if (!isLocalDate(from)) errs.from = s.errors.date;
  if (!isLocalDate(to)) errs.to = s.errors.date;
  else if (isLocalDate(from) && !rangeOk(from, to)) errs.to = s.errors.range;
  const reason = cleanText(values.reason ?? '', MAX_REASON_LENGTH);
  if (reason === null || reason === 'invalid') errs.reason = s.errors.reason;
  const classId = values.classId ? uuidSchema.safeParse(values.classId) : null;
  if (classId && !classId.success) errs.classId = s.errors.class;
  if (Object.keys(errs).length || reason === null || reason === 'invalid')
    return { ok: false, message: null, fieldErrors: errs, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('cancel_sessions_in_range', {
    p_from: from,
    p_to: to,
    p_reason: reason,
    p_class_id: classId?.data ?? null,
  });
  if (error) return { ...dbError(error.code), values };
  refresh();
  return { ok: true, message: s.bulk.done(Number(data ?? 0)) };
}

export async function addSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('addSlot', generic, () => addSlotImpl(formData));
}
export async function endSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('endSlot', generic, () => endSlotImpl(formData));
}
export async function generateSessions(
  _prev: GenerateState,
  formData: FormData,
): Promise<GenerateState> {
  return runSafely<GenerateState>('generateSessions', generic, () => generateImpl(formData));
}
export async function addSession(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('addSession', generic, () => addSessionImpl(formData));
}
export async function updateSession(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('updateSession', generic, () => updateSessionImpl(formData));
}
export async function cancelSession(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('cancelSession', generic, () => cancelSessionImpl(formData));
}
export async function deleteSession(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteSession', generic, () => deleteSessionImpl(formData));
}
export async function bulkCancelSessions(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('bulkCancelSessions', generic, () => bulkCancelImpl(formData));
}
