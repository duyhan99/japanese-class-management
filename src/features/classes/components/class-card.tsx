import Link from 'next/link';

import { Icon, type IconName } from '@/components/shared/icon';
import { ProgressBar } from '@/components/shared/progress-bar';
import { classToneBg, ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { classTone } from '../logic';

/**
 * Class card (design.md 3.2): the class colour as a 64px band, the code as a
 * tilted sticker label across its lower edge, then name, status, meta lines
 * and an optional seat bar. Link when `href` is given.
 */
export function ClassCard({
  code,
  name,
  status,
  meta,
  seats,
  href,
  children,
}: {
  code: string;
  name: string;
  status?: React.ReactNode;
  meta: { icon: IconName; text: React.ReactNode }[];
  seats?: { count: number; capacity: number | null };
  href?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      <div className={`relative h-16 flex-none ${classToneBg[classTone(code)]}`}>
        <span className="absolute -bottom-3.5 left-5 -rotate-2 rounded-[10px] bg-card px-3 py-1 text-[13px] font-bold text-foreground shadow-[0_2px_8px_rgb(0_0_0/0.12)]">
          {code}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 px-5 pt-6.5 pb-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[17px] leading-snug font-bold">{name}</span>
          {status}
        </div>
        {meta.map((m, i) => (
          <span key={i} className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Icon name={m.icon} size={16} />
            {m.text}
          </span>
        ))}
        {seats ? (
          <div className="mt-1 flex flex-col gap-1.5">
            <div className="flex justify-between text-[13px]">
              <span className="text-muted-foreground">{vi.classes.seats}</span>
              <b className="tabular-nums">
                {vi.classes.seatsValue(seats.count, seats.capacity)}
              </b>
            </div>
            {seats.capacity ? <ProgressBar value={seats.count} max={seats.capacity} /> : null}
          </div>
        ) : null}
        {children}
      </div>
    </>
  );
  return href ? (
    <Link href={href} className={`${ui.cardLink} flex h-full flex-col overflow-hidden`}>
      {body}
    </Link>
  ) : (
    <div className={`${ui.card} flex h-full flex-col overflow-hidden`}>{body}</div>
  );
}
