import Link from 'next/link';

import { Icon } from '@/components/shared/icon';
import { classToneBg } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { vi } from '@/lib/i18n/vi';
import { formatDateTime, formatTime } from '@/lib/time';

import type { SessionState } from '../logic';

import { SessionStateBadge } from './session-state-badge';

/**
 * A session as a time block (design.md 4.2 "Hôm nay"): times on the left, the
 * class colour as a bar, then class, topic and place. Cancelled sessions are
 * dashed and struck through.
 */
export function SessionBlock({
  startAt,
  endAt,
  originalStartAt,
  state,
  cancelReason,
  topic,
  locationName,
  classCode,
  className,
  classHref,
}: {
  startAt: string;
  endAt: string;
  originalStartAt: string | null;
  state: SessionState;
  cancelReason: string | null;
  topic: string | null;
  locationName: string;
  classCode: string;
  className: string;
  classHref: string;
}) {
  const cancelled = state === 'cancelled';
  return (
    <div
      className={`flex gap-4 rounded-2xl p-3.5 ${
        cancelled ? 'border border-dashed border-input' : 'bg-background'
      }`}
    >
      <div
        className={`flex min-w-16 flex-col items-center pt-0.5 tabular-nums ${cancelled ? 'line-through' : ''}`}
      >
        <span className="text-lg font-bold">{formatTime(startAt)}</span>
        <span className="text-[13px] text-muted-foreground">{formatTime(endAt)}</span>
      </div>
      <div
        aria-hidden="true"
        className={`w-1 flex-none rounded ${classToneBg[classTone(classCode)]}`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={classHref} className="font-bold text-foreground no-underline hover:underline">
            {className}
          </Link>
          <SessionStateBadge state={state} />
        </div>
        <span className="text-sm text-muted-foreground">
          {classCode}
          {topic ? ` · ${topic}` : ''}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Icon name="pin" size={16} />
          {locationName}
        </span>
        {originalStartAt ? (
          <span className="text-sm text-muted-foreground">
            {vi.schedule.rescheduledFrom(formatDateTime(originalStartAt))}
          </span>
        ) : null}
        {cancelled && cancelReason ? (
          <span className="text-sm text-danger">{vi.schedule.cancelledBecause(cancelReason)}</span>
        ) : null}
      </div>
    </div>
  );
}
