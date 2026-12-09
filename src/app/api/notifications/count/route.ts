import { NextResponse } from 'next/server';

import { myNotificationCount } from '@/features/notifications/queries';

/**
 * Unread count for the bell (Phase 11). The bell asks after each navigation,
 * in the background, so no page waits for it (OD-35). Runs under the caller's
 * session; signed-out or inactive users get 0.
 */
export async function GET() {
  const count = await myNotificationCount();
  return NextResponse.json({ count }, { headers: { 'Cache-Control': 'private, no-store' } });
}
