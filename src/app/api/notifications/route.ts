import { NextResponse } from 'next/server';

import { readMyNotifications } from '@/features/notifications/queries';

/**
 * Latest notifications for the bell panel (Phase 11). Like the notifications
 * page, reading them marks them read; `isNew` tells which were unread before.
 * Runs under the caller's session (RLS); signed-out or inactive users get [].
 */
export async function GET() {
  const items = await readMyNotifications();
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
}
