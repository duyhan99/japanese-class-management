import type { ReactNode } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';
import { formatLocalDate } from '@/lib/time';

const t = vi.student.classes;

/** One class as a student sees it: no fee (OD-36), no other students (OD-21). */
export function StudentClassCard({
  code,
  name,
  level,
  description,
  startDate,
  endDate,
  locationName,
  locationAddress,
  locationMapUrl,
  badges,
  children,
}: {
  code: string;
  name: string;
  level: string | null;
  description?: string | null;
  startDate: string | null;
  endDate: string | null;
  locationName: string | null;
  locationAddress: string | null;
  locationMapUrl: string | null;
  badges?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className={`${ui.card} flex flex-col gap-3 p-4`}>
      <div className="flex flex-col gap-1">
        <p className="font-mono text-[13px] text-muted-foreground">
          {[code, level].filter(Boolean).join(' · ')}
        </p>
        <h3 className="text-lg leading-snug font-bold break-words">{name}</h3>
        {badges ? <div className="flex flex-wrap gap-1.5">{badges}</div> : null}
      </div>
      <dl className="flex flex-col gap-1 text-sm">
        <div>
          <dt className="sr-only">{vi.classes.form.startDate}</dt>
          <dd>
            {startDate
              ? t.dates(formatLocalDate(startDate), endDate ? formatLocalDate(endDate) : null)
              : t.noDates}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{vi.classes.form.location}</dt>
          <dd>
            {locationName ?? t.noLocation}
            {locationAddress ? (
              <span className="text-muted-foreground"> · {locationAddress}</span>
            ) : null}
            {locationMapUrl ? (
              <>
                {' · '}
                <a href={locationMapUrl} target="_blank" rel="noopener noreferrer">
                  {t.map}
                </a>
              </>
            ) : null}
          </dd>
        </div>
      </dl>
      {description ? (
        <p className="text-sm whitespace-pre-line text-muted-foreground">{description}</p>
      ) : null}
      {children}
    </article>
  );
}
