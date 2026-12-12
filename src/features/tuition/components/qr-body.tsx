import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import type { TuitionQrData } from '../qr-data';

import { QrImage } from './qr-image';

const q = vi.tuition.qr;

/** The QR, its details and the hint: the same inside the page and the dialog. */
export function QrBody({ data }: { data: Extract<TuitionQrData, { bank: true }> }) {
  return (
    <div className="flex flex-col items-center gap-4">
      {data.settled ? <p className={`${ui.alertSuccess} w-full`}>{q.settled}</p> : null}
      <QrImage rows={data.rows} alt={data.alt} caption={data.caption} fileName={data.fileName} />
      <dl className="grid w-full max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
        {data.details.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className={`${ui.hint} w-full`}>{q.hint}</p>
    </div>
  );
}
