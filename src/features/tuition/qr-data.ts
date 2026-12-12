import { notFound } from 'next/navigation';
import { z } from 'zod';

import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import { qrMatrix } from '@/lib/qr/matrix';
import { formatBillingMonth } from '@/lib/time';

import { getTuition, getTuitionSettings } from './queries';
import { bankName, transferNote, vietQrPayload } from './vietqr';

const q = vi.tuition.qr;

export type TuitionQrData =
  | { bank: false }
  | {
      bank: true;
      title: string;
      intro: string;
      settled: boolean;
      rows: string[];
      alt: string;
      caption: string[];
      fileName: string;
      details: [string, string][];
    };

/**
 * OD-41: everything the VietQR screen shows for one tuition record (`id`), or
 * a test code without amount (no id). Shared by the full page and the dialog.
 * Teacher only; runs the role check and its reads in one `Promise.all`.
 */
export async function loadTuitionQr(raw: string | string[] | undefined): Promise<TuitionQrData> {
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (id !== undefined && !z.uuid().safeParse(id).success) notFound();
  const [, settings, item] = await Promise.all([
    requireRole('teacher'),
    getTuitionSettings(),
    id ? getTuition(id) : Promise.resolve(null),
  ]);
  if (id && !item) notFound();
  const bank = settings.bank;
  if (!bank) return { bank: false };

  const bankLabel = bankName(bank.bin) ?? bank.bin;
  const month = item ? formatBillingMonth(item.billingMonth.slice(0, 7)) : null;
  const note = item ? transferNote(item.billingMonth, item.studentName) : null;
  const payload = vietQrPayload({
    bin: bank.bin,
    account: bank.account,
    amount: item?.amountDue ?? null,
    note,
  });
  const account = `${bankLabel} ${bank.account}`;
  return {
    bank: true,
    title: item ? item.studentName : q.testTitle,
    intro: item && month ? `${q.month(month)} · ${item.classCode}` : q.testIntro,
    settled: item !== null && (item.isWaived || item.hasPayment || item.amountDue === 0n),
    rows: qrMatrix(payload),
    alt: q.alt(note ?? bank.account),
    caption: item && note ? [formatVnd(item.amountDue), note, account] : [account, bank.holder],
    fileName: note ? `${note.replaceAll(' ', '-')}.png` : 'QR-thu.png',
    details: [
      ...(item && note
        ? ([
            [q.amount, formatVnd(item.amountDue)],
            [q.note, note],
          ] as [string, string][])
        : []),
      [q.bank, bankLabel],
      [q.account, bank.account],
      [q.holder, bank.holder],
    ],
  };
}
