'use client';

import { useActionState, useRef, useState, useTransition } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/client';

import { createMaterial, prepareMaterialUpload, updateMaterial } from '../actions';
import { checkMaterialFile, MATERIAL_ACCEPT, type MaterialKind } from '../logic';

const f = vi.materials.form;
const e = vi.materials.errors;

type ClassOption = { id: string; code: string; name: string };

type Existing = {
  id: string;
  title: string;
  description: string | null;
  classIds: string[];
};

/**
 * Create (file upload or link) or edit (title, description, classes) a
 * material. A file goes from the browser straight to the private Storage
 * bucket with a one-time signed URL (OD-40); only its name and size reach the
 * server action, never the file itself.
 */
export function MaterialForm({
  classes,
  material,
}: {
  classes: ClassOption[];
  material?: Existing;
}) {
  const editing = Boolean(material);
  const [state, dispatch, pending] = useActionState(
    editing ? updateMaterial : createMaterial,
    initialFormState,
  );
  const [kind, setKind] = useState<MaterialKind>('file');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const err: Record<string, string | undefined> = {
    ...(state.fieldErrors ?? {}),
    ...(uploadError ? { file: uploadError } : {}),
  };
  const val = (k: string, fallback?: string | null) => state.values?.[k] ?? fallback ?? '';
  const busy = pending || uploading;

  async function submit(fd: FormData) {
    setUploadError(null);
    if (!editing && kind === 'file') {
      const file = fileRef.current?.files?.[0];
      if (!file) return setUploadError(e.fileMissing);
      const check = checkMaterialFile({ name: file.name, size: file.size });
      if (!check.ok)
        return setUploadError(
          check.error === 'type' ? e.fileType : check.error === 'size' ? e.fileSize : e.fileName,
        );
      setUploading(true);
      try {
        const ticket = await prepareMaterialUpload({ name: file.name, size: file.size });
        if (!ticket.ok) return setUploadError(ticket.message);
        const { error } = await createClient()
          .storage.from('materials')
          .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: ticket.contentType });
        if (error) return setUploadError(e.upload);
        fd.set('materialId', ticket.materialId);
        fd.set('path', ticket.path);
        fd.set('fileName', file.name);
        fd.set('size', String(file.size));
      } catch {
        return setUploadError(e.upload);
      } finally {
        setUploading(false);
      }
    }
    startTransition(() => dispatch(fd));
  }

  return (
    <form action={submit} noValidate className="flex flex-col gap-5">
      {material ? <input type="hidden" name="materialId" value={material.id} /> : null}
      <input type="hidden" name="kind" value={kind} />
      <Field name="title" label={f.title} hint={f.titleHint} error={err.title}>
        {(a) => (
          <input
            {...a}
            required
            maxLength={200}
            defaultValue={val('title', material?.title)}
            className={ui.input}
          />
        )}
      </Field>

      {editing ? null : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 text-sm font-semibold">{f.kind}</legend>
          <div className="flex flex-wrap gap-2">
            {(['file', 'link'] as const).map((k) => (
              <label
                key={k}
                className={`${kind === k ? ui.btnSoft : ui.btnSecondary} cursor-pointer has-focus-visible:ring-2`}
              >
                <input
                  type="radio"
                  name="kindChoice"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                  className="sr-only"
                />
                {k === 'file' ? f.kindFile : f.kindLink}
              </label>
            ))}
          </div>
          {kind === 'file' ? (
            <Field name="file" label={f.file} hint={f.fileHint} error={err.file}>
              {(a) => (
                // No name attribute: the file must not be posted to the server action.
                <input
                  id={a.id}
                  aria-invalid={a['aria-invalid']}
                  aria-describedby={a['aria-describedby']}
                  ref={fileRef}
                  type="file"
                  accept={MATERIAL_ACCEPT}
                  className={`${ui.input} h-auto py-2`}
                />
              )}
            </Field>
          ) : (
            <Field name="url" label={f.url} hint={f.urlHint} error={err.url}>
              {(a) => (
                <input
                  {...a}
                  type="url"
                  inputMode="url"
                  maxLength={2000}
                  placeholder="https://"
                  defaultValue={val('url')}
                  className={ui.input}
                />
              )}
            </Field>
          )}
        </fieldset>
      )}

      <Field
        name="description"
        label={f.description}
        hint={f.descriptionHint}
        error={err.description}
      >
        {(a) => (
          <textarea
            {...a}
            rows={3}
            maxLength={2000}
            defaultValue={val('description', material?.description)}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>

      <fieldset className="flex flex-col gap-2" aria-describedby="material-classes-hint">
        <legend className="mb-1.5 text-sm font-semibold">{f.classes}</legend>
        {classes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{f.noClasses}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {classes.map((c) => (
              <label key={c.id} className={`${ui.row} cursor-pointer`}>
                <input
                  type="checkbox"
                  name="classIds"
                  value={c.id}
                  defaultChecked={material?.classIds.includes(c.id)}
                  className="size-5 accent-[var(--color-primary)]"
                />
                <span className="min-w-0">
                  <b>{c.code}</b> · {c.name}
                </span>
              </label>
            ))}
          </div>
        )}
        <p id="material-classes-hint" className="text-[13px] text-muted-foreground">
          {f.classesHint}
        </p>
        {err.classIds ? <p className={`${ui.alertError} py-2`}>{err.classIds}</p> : null}
      </fieldset>

      {editing ? null : (
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" name="publish" className="size-5 accent-[var(--color-primary)]" />
          {f.publish}
        </label>
      )}

      <button type="submit" disabled={busy} className={`${ui.btnPrimary} self-start`}>
        {uploading
          ? f.uploading
          : editing
            ? pending
              ? f.saving
              : f.save
            : pending
              ? f.creating
              : f.create}
      </button>
      <FormMessage state={state as FormState} />
    </form>
  );
}
