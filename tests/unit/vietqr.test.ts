import { describe, expect, it } from 'vitest';

import {
  bankName,
  crc16,
  isValidAccount,
  isValidHolder,
  normalizeHolder,
  transferNote,
  vietQrPayload,
} from '@/features/tuition/vietqr';

describe('crc16', () => {
  it('is CRC-16/CCITT-FALSE', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
});

describe('vietQrPayload', () => {
  it('builds a static QR without amount (reference vector)', () => {
    expect(vietQrPayload({ bin: '970416', account: '257678859' })).toBe(
      '00020101021138530010A0000007270123000697041601092576788590208QRIBFTTA53037045802VN6304AE9F',
    );
  });

  it('builds a dynamic QR with amount and note (reference vector)', () => {
    expect(
      vietQrPayload({ bin: '970416', account: '257678859', amount: 10000n, note: 'Chuyen tien' }),
    ).toBe(
      '00020101021238530010A0000007270123000697041601092576788590208QRIBFTTA53037045405100005802VN62150811Chuyen tien630453E6',
    );
  });

  it('removes accents from the note and keeps it at 25 characters', () => {
    const p = vietQrPayload({
      bin: '970436',
      account: '0123456789',
      amount: 1_200_000n,
      note: 'Học phí tháng 12 năm 2026 của Nguyễn',
    });
    expect(p).toContain('54071200000');
    expect(p).toContain('0825Hoc phi thang 12 nam 202');
    expect(p.slice(-8, -4)).toBe('6304');
    expect(crc16(p.slice(0, -4))).toBe(p.slice(-4));
  });

  it('treats a zero amount as no amount', () => {
    expect(vietQrPayload({ bin: '970436', account: '0123', amount: 0n })).toContain('010211');
  });
});

describe('transferNote', () => {
  it('is "HP MM YYYY NAME" without accents', () => {
    expect(transferNote('2026-12-01', 'Nguyễn Thị Mai')).toBe('HP 12 2026 NGUYEN THI MAI');
  });

  it('drops the first words of a long name and keeps the given name', () => {
    expect(transferNote('2027-01', 'Trần Nguyễn Hoàng Phương Đông')).toBe('HP 01 2027 PHUONG DONG');
  });

  it('keeps only the prefix when even the given name is too long', () => {
    expect(transferNote('2027-01', 'Abcdefghijklmnopqrstuvwxyz')).toBe('HP 01 2027');
  });
});

describe('account fields', () => {
  it('normalises the holder name', () => {
    expect(normalizeHolder(' Nguyễn  thị Huế ')).toBe('NGUYEN THI HUE');
    expect(isValidHolder('NGUYEN THI HUE')).toBe(true);
    expect(isValidHolder('N')).toBe(false);
  });

  it('checks the account number', () => {
    expect(isValidAccount('0123456789')).toBe(true);
    expect(isValidAccount('012-345')).toBe(false);
    expect(isValidAccount('123')).toBe(false);
  });

  it('names known banks only', () => {
    expect(bankName('970436')).toBe('Vietcombank');
    expect(bankName('000000')).toBeNull();
  });
});

describe('qrMatrix', () => {
  it('draws a square QR with the three finder patterns', async () => {
    const { qrMatrix } = await import('@/lib/qr/matrix');
    const rows = qrMatrix('00020101021138530010A000000727');
    expect(rows.length).toBeGreaterThanOrEqual(21);
    expect(rows.every((r) => r.length === rows.length)).toBe(true);
    const n = rows.length;
    const corners: [number, number][] = [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ];
    for (const [x, y] of corners) {
      expect(rows[y]?.slice(x, x + 7)).toBe('1111111');
      expect(rows[y + 1]?.slice(x, x + 7)).toBe('1000001');
    }
  });
});
