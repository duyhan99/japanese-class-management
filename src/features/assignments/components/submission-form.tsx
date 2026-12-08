'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { formatBytes } from '@/features/materials/logic';
import { initialFormState, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/client';

import { prepareSubmissionUpload, submitAssignment } from '../actions';
import { checkSubmissionFile, SUBMISSION_ACCEPT, SUBMISSION_MAX_FILES } from '../logic';

const t = vi.student.assignments.form;
const e = vi.student.assignments.errors;

type ExistingFile = { path: string; fileName: string; sizeBytes: number };

/**
 * Submit or resubmit (OD-11). New files go from the browser straight to the
 * private bucket with one-time signed URLs (OD-40); only their paths and
 * names reach the server action. On a resubmission the student chooses which
 * earlier files to keep; the rest are removed after saving.
 */
export function SubmissionForm({
  assignmentId,
  existing,
  note,
}: {
  assignmentId: string;
  existing: ExistingFile[] | null;
  note: string | null;
}) {
  const [state, dispatch, pending] = useActionState(submitAssignment, initialFormState);
  // Files the student unticked; everything else already saved is kept. Paths of
  // removed files simply drop out of `existing` after the page refreshes.
  const [dropped, setDropped] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const resubmit = existing !== null;

  // After a successful (re)submission the page data refreshes: clear the picker.
  useEffect(() => {
    if (state.ok && fileRef.current) fileRef.current.value = '';
  }, [state]);

  const busy = pending || progress !== null;

  async function submit(fd: FormData) {
    setError(null);
    const picked = Array.from(fileRef.current?.files ?? []);
    const kept = (existing ?? []).filter((f) => !dropped.has(f.path));
    if (picked.length + kept.length > SUBMISSION_MAX_FILES) return setError(e.tooMany);
    for (const file of picked) {
      const c = checkSubmissionFile({ name: file.name, size: file.size });
      if (!c.ok)
        return setError(
          c.error === 'type' ? e.fileType : c.error === 'size' ? e.fileSize : e.fileName,
        );
    }
    const noteText = String(fd.get('note') ?? '').trim();
    if (picked.length + kept.length === 0 && noteText === '') return setError(e.empty);

    const files = kept.map((f) => ({ path: f.path, name: f.fileName }));
    if (picked.length) {
      try {
        setProgress(t.uploading(1, picked.length));
        const ticket = await prepareSubmissionUpload({
          assignmentId,
          files: picked.map((f) => ({ name: f.name, size: f.size })),
        });
        if (!ticket.ok) return setError(ticket.message);
        const storage = createClient().storage.from('submissions');
        for (const [i, file] of picked.entries()) {
          const tk = ticket.tickets[i];
          if (!tk) return setError(e.upload);
          setProgress(t.uploading(i + 1, picked.length));
          const { error: upError } = await storage.uploadToSignedUrl(tk.path, tk.token, file, {
            contentType: tk.contentType,
          });
          if (upError) return setError(e.upload);
          files.push({ path: tk.path, name: file.name });
        }
      } catch {
        return setError(e.upload);
      } finally {
        setProgress(null);
      }
    }
    fd.set('assignmentId', assignmentId);
    fd.set('files', JSON.stringify(files));
    startTransition(() => dispatch(fd));
  }

  const shown: FormState = error ? { ok: false, message: error } : (state as FormState);

  return (
    <form action={submit} noValidate className="flex flex-col gap-5">
      {resubmit && existing && existing.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">{t.files}</legend>
          <p className={ui.hint}>{t.resubmitHint}</p>
          {existing.map((f) => (
            <label key={f.path} className={`${ui.row} cursor-pointer`}>
              <input
                type="checkbox"
                checked={!dropped.has(f.path)}
                onChange={(ev) => {
                  const next = new Set(dropped);
                  if (ev.target.checked) next.delete(f.path);
                  else next.add(f.path);
                  setDropped(next);
                }}
                className="size-5 accent-[var(--color-primary)]"
                aria-label={`${t.keep}: ${f.fileName}`}
              />
              <span className="min-w-0 break-all">
                {f.fileName}{' '}
                <span className="text-muted-foreground">· {formatBytes(f.sizeBytes)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <Field name="newFiles" label={resubmit ? `${t.files} (+)` : t.files} hint={t.filesHint}>
        {(a) => (
          // No name attribute: files must not be posted to the server action.
          <input
            id={a.id}
            aria-describedby={a['aria-describedby']}
            ref={fileRef}
            type="file"
            multiple
            accept={SUBMISSION_ACCEPT}
            className={`${ui.input} h-auto py-2`}
          />
        )}
      </Field>

      <Field name="note" label={t.note} hint={t.noteHint} error={state.fieldErrors?.note}>
        {(a) => (
          <textarea
            {...a}
            rows={4}
            maxLength={5000}
            defaultValue={state.values?.note ?? note ?? ''}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>

      <button type="submit" disabled={busy} className={`${ui.btnPrimary} self-start`}>
        {progress ?? (pending ? t.submitting : resubmit ? t.resubmit : t.submit)}
      </button>
      <FormMessage state={shown} />
    </form>
  );
}
