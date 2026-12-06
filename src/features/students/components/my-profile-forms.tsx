'use client';

import { useActionState, useRef, useState } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { removeMyAvatar, updateMyName, uploadMyAvatar, type StudentActionState } from '../actions';
import { Field } from '@/components/shared/field';

const initial: StudentActionState = { ok: false, message: null };
const a = vi.student.account;

function Feedback({ state }: { state: StudentActionState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? 'status' : 'alert'} className={state.ok ? ui.alertSuccess : ui.alertError}>
      {state.message}
    </p>
  );
}

/** OD-31: one name — the teacher sees the new name everywhere. */
export function MyNameForm({ fullName }: { fullName: string }) {
  const [state, action, pending] = useActionState(updateMyName, initial);
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <Field
        name="fullName"
        label={a.editName}
        hint={a.nameHint}
        error={state.fieldErrors?.fullName}
      >
        {(x) => (
          <input
            {...x}
            required
            maxLength={100}
            autoComplete="name"
            defaultValue={state.values?.fullName ?? fullName}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? vi.students.form.saving : vi.students.form.save}
      </button>
      <Feedback state={state} />
    </form>
  );
}

/** OD-31: JPG/PNG/WebP ≤ 2 MB; checked again on the server and by the bucket. */
export function MyAvatarForm({ hasAvatar }: { hasAvatar: boolean }) {
  const [upState, upAction, upPending] = useActionState(uploadMyAvatar, initial);
  const [rmState, rmAction, rmPending] = useActionState(removeMyAvatar, initial);
  const formRef = useRef<HTMLFormElement>(null);
  // Show the feedback of whichever form was used last.
  const [last, setLast] = useState<'upload' | 'remove'>('upload');
  const state = last === 'remove' ? rmState : upState;
  return (
    <div className="flex flex-col gap-3">
      <form ref={formRef} action={upAction} className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{a.avatar}</p>
        <label
          className={`${ui.btnSecondary} self-start cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}
        >
          {upPending ? a.avatarUploading : a.avatarUpload}
          <input
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp"
            disabled={upPending}
            onChange={() => {
              setLast('upload');
              formRef.current?.requestSubmit();
            }}
            className="sr-only"
          />
        </label>
        <p className="text-[13px] text-muted-foreground">{a.avatarHint}</p>
      </form>
      {hasAvatar ? (
        <form action={rmAction} onSubmit={() => setLast('remove')}>
          <button type="submit" disabled={rmPending} className={ui.btnSecondary}>
            {a.avatarRemove}
          </button>
        </form>
      ) : null}
      <Feedback state={state} />
    </div>
  );
}
