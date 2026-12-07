import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { SESSION_STATUSES, type SessionStatus } from './logic';

/** A session as the student sees it (AC5.5): own classes only, with location. */
export type MySession = {
  id: string;
  classId: string;
  classCode: string;
  className: string;
  startAt: string;
  endAt: string;
  originalStartAt: string | null;
  status: SessionStatus;
  cancelReason: string | null;
  topic: string | null;
  locationName: string;
  locationAddress: string | null;
  locationMapUrl: string | null;
  /** Online lesson link of the class (OD-39), or null. */
  meetingUrl: string | null;
};

const row = z.object({
  id: z.uuid(),
  class_id: z.uuid(),
  class_code: z.string(),
  class_name: z.string(),
  start_at: z.string(),
  end_at: z.string(),
  original_start_at: z.string().nullable(),
  status: z.enum(SESSION_STATUSES),
  cancel_reason: z.string().nullable(),
  topic: z.string().nullable(),
  location_name: z.string(),
  location_address: z.string().nullable(),
  location_map_url: z.string().nullable(),
  meeting_url: z.string().nullable(),
});

/** Local dates `yyyy-MM-dd`, inclusive, at most 367 days. */
export async function getMySessions(from: string, to: string): Promise<MySession[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_sessions', { p_from: from, p_to: to });
  if (error || !data) return [];
  const rows = checkParse('getMySessions', z.array(row), data);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    id: r.id,
    classId: r.class_id,
    classCode: r.class_code,
    className: r.class_name,
    startAt: r.start_at,
    endAt: r.end_at,
    originalStartAt: r.original_start_at,
    status: r.status,
    cancelReason: r.cancel_reason,
    topic: r.topic,
    locationName: r.location_name,
    locationAddress: r.location_address,
    locationMapUrl: r.location_map_url,
    meetingUrl: r.meeting_url,
  }));
}
