import { describe, expect, it } from 'vitest';

import {
  IMPORT_MAX_ROWS,
  classifyImport,
  columnCount,
  detectMapping,
  importCounts,
  looksLikeHeader,
  mapImportRows,
  mapImportRowsWith,
  parseCsv,
  toIsoDate,
} from '@/features/students/import';

describe('parseCsv', () => {
  it('reads quotes, escaped quotes, CRLF and a BOM', () => {
    const text = '﻿Họ tên,Ghi chú\r\n"Nguyễn, Văn A","nói ""to"""\r\nTrần B,\r\n';
    expect(parseCsv(text)).toEqual([
      ['Họ tên', 'Ghi chú'],
      ['Nguyễn, Văn A', 'nói "to"'],
      ['Trần B', ''],
    ]);
  });
  it('detects the semicolon that some Excel locales write', () => {
    expect(parseCsv('Họ tên;Email\nA;a@x.vn')).toEqual([
      ['Họ tên', 'Email'],
      ['A', 'a@x.vn'],
    ]);
  });
  it('keeps a quoted multi-line cell together', () => {
    expect(parseCsv('a,b\n"x\ny",z')).toEqual([
      ['a', 'b'],
      ['x\ny', 'z'],
    ]);
  });
});

describe('toIsoDate', () => {
  it('turns dd/MM/yyyy into yyyy-MM-dd and leaves the rest', () => {
    expect(toIsoDate('5/3/2001')).toBe('2001-03-05');
    expect(toIsoDate('05.03.2001')).toBe('2001-03-05');
    expect(toIsoDate('2001-03-05')).toBe('2001-03-05');
    expect(toIsoDate('hôm qua')).toBe('hôm qua');
  });
});

describe('mapImportRows', () => {
  it('maps columns by header name in any order and ignores unknown ones', () => {
    const r = mapImportRows([
      ['Trạng thái', 'E-mail', 'HỌ TÊN', 'Ngày sinh'],
      ['Đang học', 'a@x.vn', 'Lê A', '02/01/2000'],
      ['', '', '', ''],
      ['', '', 'Phạm B', ''],
    ]);
    expect('rows' in r && r.rows).toEqual([
      {
        line: 2,
        fullName: 'Lê A',
        email: 'a@x.vn',
        phone: '',
        dateOfBirth: '2000-01-02',
        notes: '',
      },
      { line: 4, fullName: 'Phạm B', email: '', phone: '', dateOfBirth: '', notes: '' },
    ]);
  });
  it('needs a name column and at least one row, and caps the size', () => {
    expect(mapImportRows([])).toEqual({ problem: 'empty' });
    expect(mapImportRows([['Email'], ['a@x.vn']])).toEqual({ problem: 'noNameColumn' });
    expect(mapImportRows([['Họ tên']])).toEqual({ problem: 'empty' });
    const many = [
      ['Họ tên'],
      ...Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => [`HV ${i}`]),
    ];
    expect(mapImportRows(many)).toEqual({ problem: 'tooMany' });
  });
});

describe('classifyImport', () => {
  const raw = (
    o: Partial<Record<'fullName' | 'email' | 'phone' | 'dateOfBirth' | 'notes', string>>,
    line = 2,
  ) => ({
    line,
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    notes: '',
    ...o,
  });

  it('accepts valid rows and normalises phone, name and e-mail', () => {
    const [r] = classifyImport(
      [
        raw({
          fullName: '  Nguyễn   Văn A ',
          email: 'A@X.vn',
          phone: '0905 123 456',
          dateOfBirth: '2000-01-02',
        }),
      ],
      new Set(),
    );
    expect(r).toMatchObject({
      status: 'ok',
      fullName: 'Nguyễn Văn A',
      email: 'a@x.vn',
      phone: '+84905123456',
      dateOfBirth: '2000-01-02',
    });
  });

  it('rejects a missing name, a bad phone or a bad date, with the form message', () => {
    const rows = classifyImport(
      [
        raw({ email: 'a@x.vn' }, 2),
        raw({ fullName: 'B', phone: '123' }, 3),
        raw({ fullName: 'C', dateOfBirth: '31/02/2000' }, 4),
      ],
      new Set(),
    );
    expect(rows.map((r) => r.status)).toEqual(['error', 'error', 'error']);
    expect(rows.every((r) => r.reason)).toBe(true);
  });

  it('skips e-mails already stored or repeated in the file, but keeps e-mail-less rows', () => {
    const rows = classifyImport(
      [
        raw({ fullName: 'A', email: 'a@x.vn' }, 2),
        raw({ fullName: 'A2', email: 'A@x.vn' }, 3),
        raw({ fullName: 'B', email: 'b@x.vn' }, 4),
        raw({ fullName: 'C' }, 5),
        raw({ fullName: 'C' }, 6),
      ],
      new Set(['b@x.vn']),
    );
    expect(rows.map((r) => r.status)).toEqual(['ok', 'duplicate', 'exists', 'ok', 'ok']);
    expect(importCounts(rows)).toEqual({ ok: 3, exists: 1, duplicate: 1, error: 0 });
  });
});

describe('wizard helpers', () => {
  it('reads cells pasted from Excel / Google Sheets (tab separated)', () => {
    expect(parseCsv('Họ tên\tE-mail\nMai\tmai@example.com\n')).toEqual([
      ['Họ tên', 'E-mail'],
      ['Mai', 'mai@example.com'],
    ]);
  });

  it('guesses each column from its header, one column per field', () => {
    expect(detectMapping(['STT', 'Họ và tên', 'Email', 'Điện thoại', 'Email 2'])).toEqual([
      'skip',
      'fullName',
      'email',
      'phone',
      'skip',
    ]);
  });

  it('tells a header row from data', () => {
    expect(looksLikeHeader(['Họ tên', 'E-mail'])).toBe(true);
    expect(looksLikeHeader(['Nguyễn Thị Mai', 'mai@example.com'])).toBe(false);
    expect(looksLikeHeader(undefined)).toBe(false);
  });

  it('maps by the chosen columns, with or without a header', () => {
    const table = [
      ['Nguyễn Thị Mai', '0905 123 456'],
      ['Lê Văn Bình', ''],
    ];
    const r = mapImportRowsWith(table, ['fullName', 'phone'], false);
    expect('rows' in r && r.rows.map((x) => [x.line, x.fullName, x.phone])).toEqual([
      [1, 'Nguyễn Thị Mai', '0905 123 456'],
      [2, 'Lê Văn Bình', ''],
    ]);
    const withHeader = mapImportRowsWith([['a', 'b'], ...table], ['fullName', 'phone'], true);
    expect('rows' in withHeader && withHeader.rows[0]?.line).toBe(2);
  });

  it('needs a name column, and says so', () => {
    expect(mapImportRowsWith([['x']], ['skip'], false)).toEqual({ problem: 'noNameColumn' });
    expect(mapImportRowsWith([], ['fullName'], false)).toEqual({ problem: 'empty' });
  });

  it('counts the widest row for a ragged paste', () => {
    expect(columnCount([['a'], ['a', 'b', 'c'], ['a', 'b']])).toBe(3);
  });
});
