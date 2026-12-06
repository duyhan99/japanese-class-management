import { describe, expect, it } from 'vitest';

import { classRows, studentRows, tuitionRows } from '@/features/exports/logic';

describe('studentRows', () => {
  it('sorts by Vietnamese name and formats phone, date, status and classes', () => {
    const rows = studentRows([
      {
        fullName: 'Trần Văn B',
        email: null,
        phone: null,
        dateOfBirth: null,
        status: 'recordInactive',
        activeClassCodes: [],
      },
      {
        fullName: 'Đỗ Thị A',
        email: 'a@example.com',
        phone: '+84901234567',
        dateOfBirth: '2001-03-09',
        status: 'active',
        activeClassCodes: ['N5-02', 'N4-01'],
      },
    ]);
    expect(rows).toEqual([
      ['Đỗ Thị A', 'a@example.com', '0901 234 567', '09/03/2001', 'Đang hoạt động', 'N4-01, N5-02'],
      ['Trần Văn B', null, null, null, 'Đã ngưng học', ''],
    ]);
  });
});

describe('classRows', () => {
  it('writes one row per enrollment, active first, and one row for an empty class', () => {
    const rows = classRows([
      {
        code: 'N5-01',
        name: 'Sơ cấp',
        status: 'in_progress',
        enrollments: [
          {
            studentName: 'Bình',
            status: 'withdrawn',
            startDate: '2026-01-01',
            endDate: '2026-02-01',
          },
          { studentName: 'An', status: 'active', startDate: '2026-01-05', endDate: null },
        ],
      },
      { code: 'N4-01', name: 'Trung cấp', status: 'draft', enrollments: [] },
    ]);
    expect(rows).toEqual([
      ['N4-01', 'Trung cấp', 'Nháp', null, null, null, null],
      ['N5-01', 'Sơ cấp', 'Đang học', 'An', 'Đang học', '05/01/2026', null],
      ['N5-01', 'Sơ cấp', 'Đang học', 'Bình', 'Đã nghỉ', '01/01/2026', '01/02/2026'],
    ]);
  });
});

describe('tuitionRows', () => {
  it('keeps the amount as a number and spells out status and payment', () => {
    const rows = tuitionRows([
      {
        billingMonth: '2026-12-01',
        studentName: 'Mai',
        classCode: 'N5-01',
        className: 'Sơ cấp',
        amountDue: 1200000n,
        dueDate: '2026-12-10',
        status: 'paid',
        payment: { paidOn: '2026-12-03', method: 'bank_transfer', reference: 'FT123' },
        note: null,
      },
      {
        billingMonth: '2026-12-01',
        studentName: 'An',
        classCode: 'N5-01',
        className: 'Sơ cấp',
        amountDue: 600000n,
        dueDate: null,
        status: 'unpaid',
        payment: null,
        note: '4/8 buổi',
      },
    ]);
    expect(rows).toEqual([
      [
        '12/2026',
        'An',
        'N5-01',
        'Sơ cấp',
        600000n,
        null,
        'Chưa đóng',
        null,
        null,
        null,
        '4/8 buổi',
      ],
      [
        '12/2026',
        'Mai',
        'N5-01',
        'Sơ cấp',
        1200000n,
        '10/12/2026',
        'Đã đóng',
        '03/12/2026',
        'Chuyển khoản',
        'FT123',
        null,
      ],
    ]);
  });
});
