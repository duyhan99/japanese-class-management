import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { SESSION_STATUSES, type SessionStatus } from './logic';

export type SlotItem = {
  id: string;
  weekday: number;
  startTime: string; // HH:mm
  endTime: string;
  locationId: string;
  locationName: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
};

export type SessionItem = {
  id: string;
  classId: string;
  classCode: string;
  className: string;
  scheduleId: string | null;
  startAt: string;
  endAt: string;
  originalStartAt: string | null;
  status: SessionStatus;
  cancelReason: string | null;
  topic: string | null;
  locationId: string;
  locationName: string;
  locationAddress: string | null;
  locationMapUrl: string | null;
};

const hhmm = (t: string) => t.slice(0, 5);

const slotRow = z.object({
  id: z.uuid(),
  weekday: z.number().int(),
  start_time: z.string(),
  end_time: z.string(),
  location_id: z.uuid(),
  effective_from: z.string(),
  effective_to: z.string().nullable(),
  is_active: z.boolean(),
  location: z.object({ name: z.string() }),
});

const sessionRow = z.object({
  id: z.uuid(),
  class_id: z.uuid(),
  schedule_id: z.uuid().nullable(),
  start_at: z.string(),
  end_at: z.string(),
  original_start_at: z.string().nullable(),
  status: z.enum(SESSION_STATUSES),
  cancel_reason: z.string().nullable(),
  topic: z.string().nullable(),
  location_id: z.uuid(),
  location: z.object({
    name: z.string(),
    address: z.string().nullable(),
    map_url: z.string().nullable(),
  }),
  class: z.object({ code: z.string(), name: z.string() }),
});

const SESSION_COLUMNS =
  'id, class_id, schedule_id, start_at, end_at, original_start_at, status, cancel_reason, topic, location_id, location:locations(name, address, map_url), class:classes(code, name)';

const toSession = (r: z.infer<typeof sessionRow>): SessionItem => ({
  id: r.id,
  classId: r.class_id,
  classCode: r.class.code,
  className: r.class.name,
  scheduleId: r.schedule_id,
  startAt: r.start_at,
  endAt: r.end_at,
  originalStartAt: r.original_start_at,
  status: r.status,
  cancelReason: r.cancel_reason,
  topic: r.topic,
  locationId: r.location_id,
  locationName: r.location.name,
  locationAddress: r.location.address,
  locationMapUrl: r.location.map_url,
});

/** Weekly slots and every session of one class (teacher, RLS). */
export async function getClassSchedule(
  classId: string,
): Promise<{ slots: SlotItem[]; sessions: SessionItem[] }> {
  const supabase = await createClient();
  const [s, l] = await Promise.all([
    supabase
      .from('class_schedules')
      .select(
        'id, weekday, start_time, end_time, location_id, effective_from, effective_to, is_active, location:locations(name)',
      )
      .eq('class_id', classId)
      .order('weekday')
      .order('start_time'),
    supabase
      .from('lesson_sessions')
      .select(SESSION_COLUMNS)
      .eq('class_id', classId)
      .order('start_at'),
  ]);
  const slots = checkParse('getClassSchedule', z.array(slotRow), s.data ?? []);
  const sessions = checkParse('getClassSchedule', z.array(sessionRow), l.data ?? []);
  return {
    slots: slots.success
      ? slots.data.map((r) => ({
          id: r.id,
          weekday: r.weekday,
          startTime: hhmm(r.start_time),
          endTime: hhmm(r.end_time),
          locationId: r.location_id,
          locationName: r.location.name,
          effectiveFrom: r.effective_from,
          effectiveTo: r.effective_to,
          isActive: r.is_active,
        }))
      : [],
    sessions: sessions.success ? sessions.data.map(toSession) : [],
  };
}

/** Every class's sessions starting in [fromIso, toIso) — the teacher's timetable. */
export async function listSessions(fromIso: string, toIso: string): Promise<SessionItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('lesson_sessions')
    .select(SESSION_COLUMNS)
    .gte('start_at', fromIso)
    .lt('start_at', toIso)
    .order('start_at');
  const rows = checkParse('listSessions', z.array(sessionRow), data ?? []);
  return rows.success ? rows.data.map(toSession) : [];
}

/** The scheduled session that overlaps [startIso, endIso), for the OD-33 message. */
export async function findOverlap(
  startIso: string,
  endIso: string,
  exceptId: string | null,
): Promise<SessionItem | null> {
  const supabase = await createClient();
  let q = supabase
    .from('lesson_sessions')
    .select(SESSION_COLUMNS)
    .eq('status', 'scheduled')
    .lt('start_at', endIso)
    .gt('end_at', startIso)
    .limit(1);
  if (exceptId) q = q.neq('id', exceptId);
  const { data } = await q;
  const rows = checkParse('findOverlap', z.array(sessionRow), data ?? []);
  return rows.success && rows.data[0] ? toSession(rows.data[0]) : null;
}
