/** In-app notifications (Phase 11, OD-42/OD-43). Pure functions only. */

import { vi } from '@/lib/i18n/vi';
import { formatDate, formatDateTime, formatTime } from '@/lib/time';

export const NOTIFICATION_KINDS = [
  'assignment_new',
  'assignment_due',
  'session_changed',
  'submission_new',
  'request_new',
  'request_decided',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  refId: string;
  data: Record<string, unknown>;
  createdAt: string;
  isNew: boolean;
};

export type NotificationView = { title: string; detail: string | null; href: string };

const n = vi.notifications;

function str(data: Record<string, unknown>, key: string): string {
  const v = data[key];
  return typeof v === 'string' ? v : '';
}

/** Session time as "dd/MM/yyyy HH:mm–HH:mm" (or without the end). */
function sessionWhen(start: string, end: string): string {
  if (!start) return '';
  return end ? `${formatDateTime(start)}–${formatTime(end)}` : formatDateTime(start);
}

/** Vietnamese text and link of one notification (the row stores only facts). */
export function notificationView(item: NotificationItem): NotificationView {
  const d = item.data;
  switch (item.kind) {
    case 'assignment_new':
    case 'assignment_due': {
      const due = str(d, 'due_at');
      return {
        title:
          item.kind === 'assignment_new'
            ? n.assignmentNew(str(d, 'title'))
            : n.assignmentDue(str(d, 'title')),
        detail: [str(d, 'class_code'), due ? n.due(formatDate(due)) : n.noDue]
          .filter(Boolean)
          .join(' · '),
        href: `/s/assignments/${item.refId}`,
      };
    }
    case 'session_changed': {
      const cls = str(d, 'class_code');
      const when = sessionWhen(str(d, 'start_at'), str(d, 'end_at'));
      if (d.cancelled === true) {
        return { title: n.sessionCancelled(cls), detail: when || null, href: '/s/schedule' };
      }
      const from = str(d, 'old_start_at');
      const start = str(d, 'start_at');
      // Same day: "16/12/2026 18:00 → 18:30–20:00".
      const to =
        from && start && formatDate(from) === formatDate(start)
          ? when.slice(formatDate(start).length + 1)
          : when;
      return {
        title: n.sessionMoved(cls),
        detail: from && when ? n.sessionMove(formatDateTime(from), to) : when || null,
        href: '/s/schedule',
      };
    }
    case 'submission_new': {
      const student = str(d, 'student_name');
      const title = str(d, 'title');
      return {
        title:
          d.resubmitted === true
            ? n.submissionAgain(student, title)
            : n.submissionNew(student, title),
        detail: str(d, 'class_code') || null,
        href: `/t/assignments/${item.refId}`,
      };
    }
    case 'request_new':
      return {
        title: n.requestNew(str(d, 'student_name'), str(d, 'class_code')),
        detail: n.requestHint,
        href: '/t/requests',
      };
    case 'request_decided': {
      const cls = str(d, 'class_code');
      const reason = str(d, 'reason');
      return {
        title: d.approved === true ? n.requestApproved(cls) : n.requestRejected(cls),
        detail: d.approved === true ? n.requestApprovedHint : reason || null,
        href: '/s/classes',
      };
    }
  }
}

/** Badge text: up to 9, then "9+". */
export function badgeText(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > 9 ? '9+' : String(Math.floor(count));
}
