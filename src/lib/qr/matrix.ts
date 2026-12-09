import { create } from 'qrcode/lib/core/qrcode';

/**
 * QR code modules as rows of '0'/'1' (dark = '1'), quiet zone not included.
 * Pure: the page computes it on the server and the client only draws it.
 */
export function qrMatrix(text: string): string[] {
  const { size, data } = create(text, { errorCorrectionLevel: 'M' }).modules;
  const rows: string[] = [];
  for (let y = 0; y < size; y++) {
    let row = '';
    for (let x = 0; x < size; x++) row += data[y * size + x] ? '1' : '0';
    rows.push(row);
  }
  return rows;
}
