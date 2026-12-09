/**
 * VietQR (NAPAS, EMVCo) payloads for tuition transfers (Phase 10, OD-41).
 * Pure functions only. A banking app that scans the QR fills in the bank,
 * the account, the amount and the transfer note.
 */

/** Banks that accept VietQR transfers (BIN from NAPAS), most used first. */
export const BANKS: readonly { bin: string; name: string }[] = [
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970441', name: 'VIB' },
  { bin: '970443', name: 'SHB' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970426', name: 'MSB' },
  { bin: '970448', name: 'OCB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970449', name: 'LPBank' },
  { bin: '970428', name: 'Nam A Bank' },
  { bin: '970409', name: 'Bac A Bank' },
  { bin: '970454', name: 'BVBank' },
  { bin: '970429', name: 'SCB' },
  { bin: '970427', name: 'VietABank' },
  { bin: '970433', name: 'VietBank' },
  { bin: '970452', name: 'KienlongBank' },
  { bin: '970412', name: 'PVcomBank' },
  { bin: '970425', name: 'ABBANK' },
  { bin: '970419', name: 'NCB' },
  { bin: '970430', name: 'PG Bank' },
  { bin: '970400', name: 'Saigonbank' },
  { bin: '970438', name: 'BaoViet Bank' },
  { bin: '970424', name: 'Shinhan Bank' },
  { bin: '546034', name: 'Cake by VPBank' },
  { bin: '546035', name: 'Ubank by VPBank' },
  { bin: '963388', name: 'Timo' },
];

export function bankName(bin: string): string | null {
  return BANKS.find((b) => b.bin === bin)?.name ?? null;
}

/** Banks allow letters, digits and spaces in a transfer note. */
export const NOTE_MAX = 25;

/** "Học phí" → "Hoc phi": no accents; letters, digits and single spaces. */
export function toAscii(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Nguyễn Thị Huế" → "NGUYEN THI HUE". */
export function toAsciiUpper(input: string): string {
  return toAscii(input).toUpperCase();
}

/** Account holder as banks print it: capitals, no accents, letters only. */
export function normalizeHolder(input: string): string {
  return toAsciiUpper(input)
    .replace(/[^A-Z ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidHolder(holder: string): boolean {
  return /^[A-Z][A-Z ]{0,48}[A-Z]$/.test(holder);
}

export function isValidAccount(account: string): boolean {
  return /^[0-9A-Za-z]{4,19}$/.test(account);
}

/**
 * Transfer note for one tuition record: "HP 12 2026 NGUYEN THI MAI". When it
 * is too long, the first words of the name go first (the given name stays).
 * `billingMonth` is `yyyy-MM-dd` or `yyyy-MM`.
 */
export function transferNote(billingMonth: string, studentName: string): string {
  const [year, month] = billingMonth.split('-');
  const prefix = `HP ${month} ${year}`;
  const words = toAsciiUpper(studentName).split(' ').filter(Boolean);
  while (words.length > 0 && `${prefix} ${words.join(' ')}`.length > NOTE_MAX) words.shift();
  return words.length > 0 ? `${prefix} ${words.join(' ')}` : prefix;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), four upper-case hex digits. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/**
 * EMVCo text for a VietQR account transfer. With an amount the QR is
 * "dynamic" (one payment); without, "static" (the payer types the amount).
 */
export function vietQrPayload(input: {
  bin: string;
  account: string;
  amount?: bigint | null;
  note?: string | null;
}): string {
  const beneficiary = tlv('00', input.bin) + tlv('01', input.account);
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  const hasAmount = input.amount !== undefined && input.amount !== null && input.amount > 0n;
  const note = input.note ? toAscii(input.note).slice(0, NOTE_MAX).trim() : '';
  const body =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('38', merchant) +
    tlv('53', '704') +
    (hasAmount ? tlv('54', String(input.amount)) : '') +
    tlv('58', 'VN') +
    (note ? tlv('62', tlv('08', note)) : '') +
    '6304';
  return body + crc16(body);
}
