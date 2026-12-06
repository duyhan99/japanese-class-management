import { describe, expect, it } from 'vitest';

import { csvCell, csvFileName, toCsv } from '@/lib/csv';

describe('csvCell', () => {
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('Nguyễn Thị Mai')).toBe('Nguyễn Thị Mai');
    expect(csvCell(1200000)).toBe('1200000');
    expect(csvCell(12345678901234567890n)).toBe('12345678901234567890');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('quotes commas, quotes and line breaks (RFC 4180)', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('cô "Huế"')).toBe('"cô ""Huế"""');
    expect(csvCell('dòng 1\ndòng 2')).toBe('"dòng 1\ndòng 2"');
  });

  it('neutralises spreadsheet formulas in text (CSV injection)', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+84900000001')).toBe("'+84900000001");
    expect(csvCell('-1')).toBe("'-1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('\tx')).toBe("'\tx");
  });
});

describe('toCsv', () => {
  it('writes a BOM, a header row and CRLF line ends', () => {
    expect(
      toCsv(
        ['Tên', 'Số tiền'],
        [
          ['Mai', 1200000n],
          ['A, B', null],
        ],
      ),
    ).toBe('﻿Tên,Số tiền\r\nMai,1200000\r\n"A, B",\r\n');
  });

  it('writes only the header when there are no rows', () => {
    expect(toCsv(['A'], [])).toBe('﻿A\r\n');
  });
});

describe('csvFileName', () => {
  it('keeps the name ASCII and dated', () => {
    expect(csvFileName('hoc-phi-2026-12', '2026-12-06')).toBe('hoc-phi-2026-12-2026-12-06.csv');
    expect(csvFileName('Học viên', '2026-12-06')).toBe('h-c-vi-n-2026-12-06.csv');
    expect(csvFileName('***', '2026-12-06')).toBe('export-2026-12-06.csv');
  });
});
