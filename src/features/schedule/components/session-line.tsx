import Link from 'next/link';
import type { ReactNode } from 'react';

import { vi } from '@/lib/i18n/vi';
import { formatDate, formatDateTime, formatTime } from '@/lib/time';

import type { SessionState } from '../logic';

import { SessionStateBadge } from './session-state-badge';

const t = vi.schedule;

/** One session: time, class (optional link), location, topic, state, notes. */
export function SessionLine({
  startAt,
  endAt,
  originalStartAt,
  state,
  cancelReason,
  topic,
  locationName,
  locationMapUrl,
  meetingUrl,
  classLabel,
  classHref,
  showDate = true,
  children,
}: {
  startAt: string;
  endAt: string;
  originalStartAt: string | null;
  state: SessionState;
  cancelReason: string | null;
  topic: string | null;
  locationName: string;
  locationMapUrl?: string | null;
  /** Online lesson link (OD-39), shown for sessions that are not over or cancelled. */
  meetingUrl?: string | null;
  classLabel?: string;
  classHref?: string;
  showDate?: boolean;
  children?: ReactNode;
}) {
  const time = `${formatTime(startAt)}–${formatTime(endAt)}`;
  return (
    <div className={`flex flex-col gap-1.5 py-3 ${state === 'cancelled' ? 'opacity-75' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`font-semibold ${state === 'cancelled' ? 'line-through' : ''}`}>
          {showDate ? `${formatDate(startAt)} · ` : ''}
          {time}
        </span>
        <SessionStateBadge state={state} />
      </div>
      {classLabel ? (
        classHref ? (
          <Link href={classHref} className="text-sm font-semibold">
            {classLabel}
          </Link>
        ) : (
          <span className="text-sm font-semibold">{classLabel}</span>
        )
      ) : null}
      <span className="text-sm text-muted-foreground">
        {locationName}
        {locationMapUrl ? (
          <>
            {' · '}
            <a href={locationMapUrl} target="_blank" rel="noopener noreferrer">
              {vi.student.schedule.map}
            </a>
          </>
        ) : null}
        {topic ? ` · ${topic}` : ''}
        {meetingUrl && state === 'upcoming' ? (
          <>
            {' · '}
            <a href={meetingUrl} target="_blank" rel="noopener noreferrer">
              {vi.student.schedule.online}
            </a>
          </>
        ) : null}
      </span>
      {originalStartAt ? (
        <span className="text-sm text-muted-foreground">
          {t.rescheduledFrom(formatDateTime(originalStartAt))}
        </span>
      ) : null}
      {state === 'cancelled' && cancelReason ? (
        <span className="text-sm text-danger">{t.cancelledBecause(cancelReason)}</span>
      ) : null}
      {children}
    </div>
  );
}
