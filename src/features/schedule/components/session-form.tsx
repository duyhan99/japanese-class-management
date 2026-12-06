'use client';

import { useActionState, useId } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { addSession, updateSession } from '../actions';
import { MAX_TOPIC_LENGTH } from '../logic';

const t = vi.schedule.session;

export type SessionDefaults = {
  date: string;
  startTime: string;
  endTime: string;
  locationId: string;
  topic: string;
};

/** Add a one-off session (OD-09: teacher only) or edit/reschedule one (AC5.4). */
export function SessionForm({
  mode,
  classId,
  sessionId,
  defaults,
  locations,
}: {
  mode: 'add' | 'edit';
  classId?: string;
  sessionId?: string;
  defaults: SessionDefaults;
  locations: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    mode === 'add' ? addSession : updateSession,
    initialFormState,
  );
  const uid = useId();
  const err = state.fieldErrors ?? {};
  const val = (k: keyof SessionDefaults) => state.values?.[k] ?? defaults[k];
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      {classId ? <input type="hidden" name="classId" value={classId} /> : null}
      {sessionId ? <input type="hidden" name="sessionId" value={sessionId} /> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field idPrefix={uid} name="date" label={t.date} error={err.date}>
          {(a) => <input {...a} type="date" defaultValue={val('date')} className={ui.input} />}
        </Field>
        <Field idPrefix={uid} name="startTime" label={t.startTime} error={err.startTime}>
          {(a) => (
            <input
              {...a}
              type="time"
              step={300}
              defaultValue={val('startTime')}
              className={ui.input}
            />
          )}
        </Field>
        <Field idPrefix={uid} name="endTime" label={t.endTime} error={err.endTime}>
          {(a) => (
            <input
              {...a}
              type="time"
              step={300}
              defaultValue={val('endTime')}
              className={ui.input}
            />
          )}
        </Field>
      </div>
      <Field idPrefix={uid} name="locationId" label={t.location} error={err.locationId}>
        {(a) => (
          <select {...a} defaultValue={val('locationId')} className={ui.input}>
            <option value="">—</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field idPrefix={uid} name="topic" label={t.topic} hint={t.topicHint} error={err.topic}>
        {(a) => (
          <input
            {...a}
            maxLength={MAX_TOPIC_LENGTH}
            autoComplete="off"
            defaultValue={val('topic')}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {mode === 'add' ? (pending ? t.submitting : t.submit) : pending ? t.saving : t.save}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
