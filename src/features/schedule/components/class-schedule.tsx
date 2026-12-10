import type { ClassStatus } from '@/features/classes/logic';
import { DialogButton } from '@/components/ui/dialog';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';
import { formatLocalDate, formatTime, toLocalDate } from '@/lib/time';

import { defaultGenerateRange, sessionState } from '../logic';
import type { SessionItem, SlotItem } from '../queries';

import { GenerateForm } from './generate-form';
import { SessionActions } from './session-actions';
import { SessionForm } from './session-form';
import { SessionLine } from './session-line';
import { AddSlotForm, EndSlotButton } from './slot-forms';

const t = vi.schedule;

/** "Lịch học" section of the class page (Phase 5). */
export function ClassSchedule({
  classId,
  classStatus,
  startDate,
  endDate,
  today,
  now,
  slots,
  sessions,
  locations,
}: {
  classId: string;
  classStatus: ClassStatus;
  startDate: string | null;
  endDate: string | null;
  today: string;
  now: number;
  slots: SlotItem[];
  sessions: SessionItem[];
  locations: { id: string; name: string }[];
}) {
  const readOnly = classStatus === 'closed' || classStatus === 'archived';
  const withState = sessions.map((s) => ({ ...s, state: sessionState(s, now) }));
  const upcoming = withState.filter(
    (s) => s.state === 'upcoming' || (s.state === 'cancelled' && Date.parse(s.endAt) > now),
  );
  const past = withState.filter((s) => !upcoming.includes(s)).reverse();
  const activeSlots = slots.filter((s) => s.isActive);
  const range = defaultGenerateRange(today, startDate, endDate);
  // Slots are only a weekly template: sessions appear after "Xem trước" → "Tạo buổi"
  // (BR-SCH-07). Say so while nothing upcoming is on the calendar.
  const nudge =
    upcoming.length > 0
      ? null
      : activeSlots.length
        ? t.nudge.noSessions
        : classStatus === 'open' || classStatus === 'in_progress'
          ? t.nudge.noSlots
          : null;

  return (
    <div className="flex flex-col gap-6">
      {readOnly ? (
        <p className="rounded-control bg-neutral-bg px-3.5 py-3 text-sm">{t.list.readOnly}</p>
      ) : nudge ? (
        <p role="status" className="rounded-control bg-warning-bg px-3.5 py-3 text-sm text-warning">
          {nudge}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <h3 className="font-bold">{t.slots.heading}</h3>
        <p className="text-sm text-muted-foreground">{t.slots.intro}</p>
        {activeSlots.length ? (
          <ul className="divide-y divide-border">
            {activeSlots.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">
                    {t.weekdays[s.weekday]} · {s.startTime}–{s.endTime}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {s.locationName} ·{' '}
                    {t.slots.range(
                      formatLocalDate(s.effectiveFrom),
                      s.effectiveTo ? formatLocalDate(s.effectiveTo) : null,
                    )}
                  </span>
                </div>
                {readOnly ? null : (
                  <EndSlotButton
                    slotId={s.id}
                    label={`${t.weekdays[s.weekday]} ${s.startTime}–${s.endTime}`}
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t.slots.none}</p>
        )}
        {readOnly ? null : (
          <DialogButton className={ui.btnSecondary} title={t.slots.add} label={t.slots.add}>
            <AddSlotForm classId={classId} today={today} locations={locations} />
          </DialogButton>
        )}
      </div>

      {readOnly ? null : (
        <div className="flex flex-col gap-3">
          <h3 className="font-bold">{t.generate.heading}</h3>
          {activeSlots.length ? (
            <>
              <p className="text-sm text-muted-foreground">{t.generate.intro}</p>
              <GenerateForm classId={classId} defaultFrom={range.from} defaultTo={range.to} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t.generate.needSlot}</p>
          )}
        </div>
      )}

      {readOnly ? null : (
        <DialogButton
          className={ui.btnSecondary}
          title={t.session.add}
          label={t.session.add}
          size="lg"
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{t.session.addIntro}</p>
            <div className="mt-3">
              <SessionForm
                mode="add"
                classId={classId}
                defaults={{
                  date: today,
                  startTime: activeSlots[0]?.startTime ?? '18:00',
                  endTime: activeSlots[0]?.endTime ?? '19:30',
                  locationId: activeSlots[0]?.locationId ?? locations[0]?.id ?? '',
                  topic: '',
                }}
                locations={locations}
              />
            </div>
          </div>
        </DialogButton>
      )}

      <div className="flex flex-col gap-1">
        <h3 className="font-bold">{t.list.upcoming(upcoming.length)}</h3>
        {upcoming.length ? (
          <ul className="divide-y divide-border">
            {upcoming.map((s) => (
              <li key={s.id}>
                <SessionLine
                  startAt={s.startAt}
                  endAt={s.endAt}
                  originalStartAt={s.originalStartAt}
                  state={s.state}
                  cancelReason={s.cancelReason}
                  topic={s.topic}
                  locationName={s.locationName}
                  locationMapUrl={s.locationMapUrl}
                >
                  {s.state === 'upcoming' && classStatus !== 'archived' ? (
                    <SessionActions
                      sessionId={s.id}
                      canDelete={Date.parse(s.startAt) > now}
                      locations={locations}
                      defaults={{
                        date: toLocalDate(s.startAt),
                        startTime: formatTime(s.startAt),
                        endTime: formatTime(s.endAt),
                        locationId: s.locationId,
                        topic: s.topic ?? '',
                      }}
                    />
                  ) : null}
                </SessionLine>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t.list.upcomingEmpty}</p>
        )}
      </div>

      {past.length ? (
        <details>
          <summary className="cursor-pointer font-bold">{t.list.past(past.length)}</summary>
          <ul className="divide-y divide-border">
            {past.map((s) => (
              <li key={s.id}>
                <SessionLine
                  startAt={s.startAt}
                  endAt={s.endAt}
                  originalStartAt={s.originalStartAt}
                  state={s.state}
                  cancelReason={s.cancelReason}
                  topic={s.topic}
                  locationName={s.locationName}
                />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
