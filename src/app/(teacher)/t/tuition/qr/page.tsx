import { notFound } from 'next/navigation';
import { z } from 'zod';

import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { QrImage } from '@/features/tuition/components/qr-image';
import { getTuition, getTuitionSettings } from '@/features/tuition/queries';
import { bankName, transferNote, vietQrPayload } from '@/features/tuition/vietqr';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import { qrMatrix } from '@/lib/qr/matrix';
import { formatBillingMonth } from '@/lib/time';

const q = vi.tuition.qr;

/**
 * OD-41: VietQR code for one tuition record (`?id=`), or a test code without
 * amount (no id). Teacher only: she shows it on her phone or sends the image.
 */
export default async function TuitionQrPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const raw = (await searchParams).id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (id !== undefined && !z.uuid().safeParse(id).success) notFound();
  const [, settings, item] = await Promise.all([
    requireRole('teacher'),
    getTuitionSettings(),
    id ? getTuition(id) : Promise.resolve(null),
  ]);
  if (id && !item) notFound();
  const bank = settings.bank;
  const back = { href: '/t/tuition', label: q.back };

  if (!bank) {
    return (
      <>
        <PageHeader ja={vi.ja.tuition} title={q.title} back={back} />
        <p className={`${ui.cardTip} px-5 py-4`}>{q.noBank}</p>
      </>
    );
  }

  const bankLabel = bankName(bank.bin) ?? bank.bin;
  const month = item ? formatBillingMonth(item.billingMonth.slice(0, 7)) : null;
  const note = item ? transferNote(item.billingMonth, item.studentName) : null;
  const payload = vietQrPayload({
    bin: bank.bin,
    account: bank.account,
    amount: item?.amountDue ?? null,
    note,
  });
  const rows = qrMatrix(payload);
  const settled = item !== null && (item.isWaived || item.hasPayment || item.amountDue === 0n);

  const details: [string, string][] = [
    ...(item && note
      ? ([
          [q.amount, formatVnd(item.amountDue)],
          [q.note, note],
        ] as [string, string][])
      : []),
    [q.bank, bankLabel],
    [q.account, bank.account],
    [q.holder, bank.holder],
  ];
  const account = `${bankLabel} ${bank.account}`;
  const caption =
    item && note ? [formatVnd(item.amountDue), note, account] : [account, bank.holder];

  return (
    <>
      <PageHeader
        ja={vi.ja.tuition}
        title={item ? item.studentName : q.testTitle}
        intro={item && month ? `${q.month(month)} · ${item.classCode}` : q.testIntro}
        back={back}
      />
      {settled ? <p className={ui.alertSuccess}>{q.settled}</p> : null}
      <section className={`${ui.card} ${ui.cardBody} items-center`}>
        <QrImage
          rows={rows}
          alt={q.alt(note ?? bank.account)}
          caption={caption}
          fileName={note ? `${note.replaceAll(' ', '-')}.png` : 'QR-thu.png'}
        />
        <dl className="grid w-full max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          {details.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-semibold break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className={ui.hint}>{q.hint}</p>
    </>
  );
}
