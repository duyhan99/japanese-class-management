# Phase 11 — Notifications (plan)

**Status:** DELIVERED (11a in-app) — OD-42 and OD-43 decided on 09-Dec-2026. OD-40 kept Phase 8 without notifications.

**As built:** table `notifications` (recipient, kind, ref, `data` facts; the app writes the text and link from `vi.ts`), RLS "own rows, active user", no direct writes. Triggers: assignment published from draft; future session cancelled or moved; submission or resubmission; new enrollment request. "Due soon" (published, due within 48 hours, not submitted, once per assignment) is added by `my_notification_count()` when the student opens the app, so no scheduled job is needed. The bell (`NotificationBell`) fetches `/api/notifications/count` in the background after each navigation (no page waits, OD-35). Clicking it opens a panel (Facebook-style) that loads `/api/notifications` (the latest 8 shown, a link to the full page); `get_my_notifications()` returns the latest 50 and marks them read. Rows older than 90 days are dropped by the same count call. Erasure (OD-19) removes the student's rows and the Teacher's rows naming the student.
**Priority:** P1. **Depends on:** Phases 4, 5, 8. **Size:** 11a small–medium, 11b medium.

## Channels

| Channel | Works when | Cost / setup | Notes |
|---|---|---|---|
| **In-app** (bell with unread count + list) | The user opens the app | Free; one table, DB triggers write rows | Always the base: every other channel links back to it. |
| **Web Push** (phone notification) | App closed. Android: any browser. iPhone: only after "Add to Home Screen" (iOS 16.4+) | Free; VAPID keys (secret in Cloudflare), a service worker, a sender (Worker route or Supabase function) | Best fit: our students already use the app as a home-screen app. The user must tap "Bật thông báo". |
| **E-mail** | Always | Free tier of an e-mail service (e.g. Resend ~100/day); domain setup | Student e-mails are entered by the Teacher (OD-14) and may not be read. Low value. |
| **Zalo** (ZNS / OA) | Always, what Vietnamese users read | Verified business OA, paid per message, templates approved by Zalo | Out of scope for now. |
| SMS | Always | Paid per message | Out of scope. |

## Events (candidates)

| Event | To | Why |
|---|---|---|
| Session cancelled or moved | Students of the class | Most useful: avoids coming to a cancelled class. |
| Session starts in 1 hour / online link ready | Students of the class | Reminder. Needs a scheduled job (Cloudflare Cron Trigger). |
| New material published | Students of the shared classes | |
| New assignment published; due tomorrow | Students of the class | "Due tomorrow" needs the scheduled job. |
| Grade released | That student | |
| Enrollment request approved / rejected | That student | |
| New enrollment request | Teacher | |
| New submission | Teacher | Could be a daily summary instead of one per submission. |
| Tuition due / overdue | — | Not without reopening OD-36 / OD-41. |

## Proposed split

- **11a In-app:** table `notifications` (recipient, kind, title, link, read_at), RLS "own rows only", rows written by triggers on the events above; bell in the student tab bar and the teacher nav; "mark all read"; old rows deleted after 90 days (scheduled job). One extra query per page is avoided by reading the unread count in the layout query that already runs (OD-35).
- **11b Web Push:** opt-in button, push subscriptions table, VAPID secret in Cloudflare, sender, plus a Cloudflare Cron Trigger for reminders. Quiet hours (no push 22:00–07:00).

## OD-42 — Channels (DECIDED 09-Dec-2026)

**In-app only (11a).** 11b Web Push is not planned for now (free; can be added later if asked). No e-mail, Zalo or SMS.

## OD-43 — Events (DECIDED 09-Dec-2026)

Students: **new assignment**, **assignment due soon** (not yet submitted), **session cancelled or moved**. Teacher: **new submission**, **new enrollment request**. Nothing else for now.

## Acceptance criteria (draft)

- AC11.1 A user reads and marks only their own notifications (pgTAP RLS matrix).
- AC11.2 A withdrawn student gets no new notification for that class.
- AC11.3 Push is sent only to users who opted in, never during quiet hours, and a dead subscription is removed.
