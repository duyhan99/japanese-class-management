'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { addAttachments, removeAttachment } from '../actions';
import type { Attachment } from '../queries';
import { AttachmentFields } from './attachment-fields';
import { AttachmentLink } from './attachment-link';
import { countLines, uploadAttachments } from './upload-attachments';

const t = vi.assignments.attachments;

/** Teacher: exercise files and links of an assignment (list, remove, add). */
export function AttachmentManager({
  assignmentId,
  attachments,
}: {
  assignmentId: string;
  attachments: Attachment[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className={ui.cardTitle}>{t.heading}</h2>
        <p className={ui.hint}>{t.intro}</p>
      </div>
      {attachments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {attachments.map((a) => (
            <li key={a.id} className={`${ui.row} items-start`}>
              <AttachmentLink item={a} />
              <RemoveButton attachmentId={a.id} label={t.removeLabel(a.fileName ?? a.url ?? '')} />
            </li>
          ))}
        </ul>
      )}
      <AddForm assignmentId={assignmentId} />
    </div>
  );
}

function RemoveButton({ attachmentId, label }: { attachmentId: string; label: string }) {
  const [state, action, pending] = useActionState(removeAttachment, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(t.removeConfirm)) ev.preventDefault();
      }}
      className="flex flex-none flex-col items-end gap-1"
    >
      <input type="hidden" name="attachmentId" value={attachmentId} />
      <button type="submit" disabled={pending} aria-label={label} className={ui.btnDanger}>
        {t.remove}
      </button>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}

function AddForm({ assignmentId }: { assignmentId: string }) {
  const [state, dispatch, pending] = useActionState(addAttachments, initialFormState);
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const busy = pending || progress !== null;

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  async function submit(fd: FormData) {
    setUploadError(null);
    const files = Array.from(fileRef.current?.files ?? []);
    const links = String(fd.get('links') ?? '');
    if (files.length === 0 && countLines(links) === 0) return setUploadError(t.nothing);
    const outcome = await uploadAttachments(files, countLines(links), (i, n) =>
      setProgress(t.uploading(i, n)),
    );
    setProgress(null);
    if (!outcome.ok) return setUploadError(outcome.message);
    fd.set('attachments', outcome.json);
    startTransition(() => dispatch(fd));
  }

  return (
    <form
      ref={formRef}
      action={submit}
      noValidate
      className="flex flex-col gap-4 border-t border-border pt-4"
    >
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <AttachmentFields
        fileRef={fileRef}
        errors={{ files: uploadError ?? state.fieldErrors?.files, links: state.fieldErrors?.links }}
        defaultLinks={state.ok ? '' : state.values?.links}
      />
      <button type="submit" disabled={busy} className={`${ui.btnSecondary} self-start`}>
        {progress ?? (pending ? t.adding : t.add)}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
