import type { ReactNode } from 'react';

import { Icon } from '@/components/shared/icon';
import { classToneBg, ui } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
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
    <article className={`${ui.card} flex flex-col overflow-hidden`}>
      <div className={`relative h-12 flex-none ${classToneBg[classTone(code)]}`}>
        <span className="absolute -bottom-3 left-4 -rotate-2 rounded-[10px] bg-card px-3 py-1 text-[13px] font-bold shadow-[0_2px_8px_rgb(0_0_0/0.12)]">
          {code}
        </span>
      </div>
      <div className="flex flex-col gap-3 px-4 pt-6 pb-4">
        <div className="flex flex-col gap-1.5">
          <h3 className="text-lg leading-snug font-bold break-words">
            {name}
            {level ? (
              <span className="ml-2 text-sm font-semibold text-muted-foreground">{level}</span>
            ) : null}
          </h3>
          {badges ? <div className="flex flex-wrap gap-1.5">{badges}</div> : null}
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex items-start gap-2">
            <dt className="mt-0.5 text-muted-foreground">
              <Icon name="calendar" size={16} />
              <span className="sr-only">{vi.classes.form.startDate}</span>
            </dt>
            <dd>
              {startDate
                ? t.dates(formatLocalDate(startDate), endDate ? formatLocalDate(endDate) : null)
                : t.noDates}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="mt-0.5 text-muted-foreground">
              <Icon name="pin" size={16} />
              <span className="sr-only">{vi.classes.form.location}</span>
            </dt>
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
      </div>
    </article>
  );
}
