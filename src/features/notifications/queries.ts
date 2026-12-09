import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { NOTIFICATION_KINDS, type NotificationItem } from './logic';

/** Unread count for the bell; for a student it also adds "due soon" reminders. */
export async function myNotificationCount(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('my_notification_count');
  const row = checkParse('myNotificationCount', z.number().int().nonnegative(), data ?? 0);
  return row.success ? row.data : 0;
}

const notificationRow = z.object({
  id: z.uuid(),
  kind: z.enum(NOTIFICATION_KINDS),
  ref_id: z.uuid(),
  data: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  read_at: z.string().nullable(),
});

/** The latest 50; reading them marks them read (the RPC returns the state before). */
export async function readMyNotifications(): Promise<NotificationItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_my_notifications');
  const rows = checkParse('readMyNotifications', z.array(notificationRow), data ?? []);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    id: r.id,
    kind: r.kind,
    refId: r.ref_id,
    data: r.data,
    createdAt: r.created_at,
    isNew: r.read_at === null,
  }));
}
