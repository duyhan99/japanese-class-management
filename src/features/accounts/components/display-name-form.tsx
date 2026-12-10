'use client';

import { useActionState, useRef, useState } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import {
  removeMyTeacherAvatar,
  updateMyDisplayName,
  uploadMyTeacherAvatar,
  type AccountActionState,
  type NameActionState,
} from '../actions';

const a = vi.teacher.account;
const initial: NameActionState = { ok: false, message: null };

/** The teacher renames herself (profiles.display_name); shown in the sidebar and greeting. */
export function DisplayNameForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(updateMyDisplayName, initial);
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <Field name="displayName" label={a.name} hint={a.nameHint} error={state.error}>
        {(x) => (
          <input
            {...x}
            required
            maxLength={100}
            autoComplete="name"
            defaultValue={displayName}
            className={ui.input}
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {pending ? a.saving : a.save}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

const noAvatarState: AccountActionState = { ok: false, message: null };

/** The teacher's own avatar: JPG/PNG/WebP ≤ 2 MB; checked again on the server and by the bucket. */
export function TeacherAvatarForm({ hasAvatar }: { hasAvatar: boolean }) {
  const [upState, upAction, upPending] = useActionState(uploadMyTeacherAvatar, noAvatarState);
  const [rmState, rmAction, rmPending] = useActionState(removeMyTeacherAvatar, noAvatarState);
  const formRef = useRef<HTMLFormElement>(null);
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
      <FormMessage state={state} />
    </div>
  );
}
