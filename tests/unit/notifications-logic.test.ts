import { describe, expect, it } from 'vitest';

import { badgeText, notificationView, type NotificationItem } from '@/features/notifications/logic';

const base = {
  id: '00000000-0000-4000-8000-000000000001',
  refId: '00000000-0000-4000-8000-0000000000aa',
  createdAt: '2026-12-09T03:00:00Z',
  isNew: true,
};
const item = (kind: NotificationItem['kind'], data: Record<string, unknown>): NotificationItem => ({
  ...base,
  kind,
  data,
});

describe('notificationView', () => {
  it('new assignment links to it and shows the due date in Viet Nam time', () => {
    const v = notificationView(
      item('assignment_new', {
        title: 'Bài 5',
        class_code: 'N5-01',
        due_at: '2026-12-12T16:59:00Z',
      }),
    );
    expect(v.title).toBe('Bài tập mới: Bài 5');
    expect(v.detail).toBe('N5-01 · Hạn nộp 12/12/2026');
    expect(v.href).toBe(`/s/assignments/${base.refId}`);
  });

  it('due soon without a due date says so', () => {
    const v = notificationView(
      item('assignment_due', { title: 'Bài 6', class_code: 'N5-01', due_at: null }),
    );
    expect(v.title).toBe('Sắp đến hạn nộp: Bài 6');
    expect(v.detail).toBe('N5-01 · Không có hạn nộp');
  });

  it('cancelled session shows when it was', () => {
    const v = notificationView(
      item('session_changed', {
        class_code: 'N5-01',
        cancelled: true,
        start_at: '2026-12-10T11:00:00Z',
        end_at: '2026-12-10T12:30:00Z',
      }),
    );
    expect(v.title).toBe('Buổi học lớp N5-01 bị huỷ');
    expect(v.detail).toBe('10/12/2026 18:00–19:30');
    expect(v.href).toBe('/s/schedule');
  });

  it('moved session shows old and new time', () => {
    const v = notificationView(
      item('session_changed', {
        class_code: 'N5-01',
        cancelled: false,
        start_at: '2026-12-10T12:00:00Z',
        end_at: '2026-12-10T13:30:00Z',
        old_start_at: '2026-12-10T11:00:00Z',
      }),
    );
    expect(v.title).toBe('Buổi học lớp N5-01 đổi giờ');
    expect(v.detail).toBe('10/12/2026 18:00 → 19:00–20:30');
  });

  it('moved to another day shows both dates', () => {
    const v = notificationView(
      item('session_changed', {
        class_code: 'N5-01',
        cancelled: false,
        start_at: '2026-12-11T11:00:00Z',
        end_at: '2026-12-11T12:30:00Z',
        old_start_at: '2026-12-10T11:00:00Z',
      }),
    );
    expect(v.detail).toBe('10/12/2026 18:00 → 11/12/2026 18:00–19:30');
  });

  it('teacher events link to the assignment and the requests page', () => {
    const s = notificationView(
      item('submission_new', {
        student_name: 'Mai',
        title: 'Bài 5',
        class_code: 'N5-01',
        resubmitted: true,
      }),
    );
    expect(s.title).toBe('Mai đã nộp lại bài Bài 5');
    expect(s.href).toBe(`/t/assignments/${base.refId}`);
    const r = notificationView(item('request_new', { student_name: 'Khoa', class_code: 'N4-02' }));
    expect(r.title).toBe('Khoa xin vào lớp N4-02');
    expect(r.href).toBe('/t/requests');
  });

  it('tells a student the request was decided', () => {
    const ok = notificationView(item('request_decided', { class_code: 'N5-01', approved: true }));
    expect(ok.title).toBe('Cô đã duyệt yêu cầu vào lớp N5-01');
    expect(ok.detail).toBe('Bạn đã được thêm vào lớp.');
    expect(ok.href).toBe('/s/classes');
    const no = notificationView(
      item('request_decided', { class_code: 'N5-01', approved: false, reason: 'Lớp đã đủ' }),
    );
    expect(no.title).toBe('Cô đã từ chối yêu cầu vào lớp N5-01');
    expect(no.detail).toBe('Lớp đã đủ');
    expect(notificationView(item('request_decided', { approved: false })).detail).toBeNull();
  });

  it('survives missing fields', () => {
    expect(notificationView(item('request_new', {})).title).toBe(' xin vào lớp ');
  });
});

describe('badgeText', () => {
  it('hides zero and caps at 9+', () => {
    expect(badgeText(0)).toBeNull();
    expect(badgeText(3)).toBe('3');
    expect(badgeText(12)).toBe('9+');
    expect(badgeText(Number.NaN)).toBeNull();
  });
});
