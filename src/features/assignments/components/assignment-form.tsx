'use client';

import { useActionState, useRef, useState, useTransition } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { DateInput } from '@/components/ui/date-picker';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { createAssignment, updateAssignment } from '../actions';
import { formatScore, formatTags, SOURCE_MAX } from '../logic';
import { AttachmentFields } from './attachment-fields';
import { countLines, uploadAttachments } from './upload-attachments';

const f = vi.assignments.form;

type ClassOption = { id: string; code: string; name: string };

export type AssignmentFormValues = {
  id: string;
  classLabel: string;
  title: string;
  instructions: string | null;
  dueDate: string;
  maxScore: number | null;
  source: string | null;
  tags: string[];
};

/** Create (pick the class) or edit an assignment (the class is fixed). */
export function AssignmentForm({
  classes,
  defaultClassId,
  assignment,
}: {
  classes: ClassOption[];
  defaultClassId?: string;
  assignment?: AssignmentFormValues;
}) {
  const editing = Boolean(assignment);
  const [state, action, pending] = useActionState(
    editing ? updateAssignment : createAssignment,
    initialFormState,
  );
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const busy = pending || progress !== null;
  const err: Record<string, string | undefined> = {
    ...(state.fieldErrors ?? {}),
    ...(uploadError ? { files: uploadError } : {}),
  };

  // Creating: exercise files go to Storage first, then the form is sent.
  async function submit(fd: FormData) {
    setUploadError(null);
    const files = Array.from(fileRef.current?.files ?? []);
    const outcome = await uploadAttachments(
      files,
      countLines(String(fd.get('links') ?? '')),
      (i, n) => setProgress(vi.assignments.attachments.uploading(i, n)),
    );
    setProgress(null);
    if (!outcome.ok) return setUploadError(outcome.message);
    fd.set('attachments', outcome.json);
    startTransition(() => action(fd));
  }
  const val = (k: string, fallback?: string | null) => state.values?.[k] ?? fallback ?? '';
  const picked = state.values?.classIds
    ? state.values.classIds.split(',')
    : defaultClassId
      ? [defaultClassId]
      : [];
  const [scoring, setScoring] = useState<'scored' | 'feedback'>(
    (state.values?.scoring as 'scored' | 'feedback' | undefined) ??
      (assignment && assignment.maxScore === null ? 'feedback' : 'scored'),
  );

  return (
    <form action={editing ? action : submit} noValidate className="flex flex-col gap-5">
      {assignment ? (
        <>
          <input type="hidden" name="assignmentId" value={assignment.id} />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">{f.class}</p>
            <p>{assignment.classLabel}</p>
            <p className={ui.hint}>{f.classFixed}</p>
          </div>
        </>
      ) : (
        <fieldset className="flex flex-col gap-2" aria-describedby="classIds-hint">
          <legend className="mb-1.5 text-sm font-semibold">{f.class}</legend>
          <p id="classIds-hint" className={ui.hint}>
            {f.classHint}
          </p>
          {classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{f.noClasses}</p>
          ) : (
            <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
              {classes.map((c) => (
                <label
                  key={c.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-input bg-card px-3.5 py-2 text-[15px] has-checked:border-primary has-checked:bg-brand-soft"
                >
                  <input
                    type="checkbox"
                    name="classIds"
                    value={c.id}
                    defaultChecked={picked.includes(c.id)}
                    className="size-5 flex-none accent-[var(--color-primary)]"
                  />
                  <span className="min-w-0 break-words">
                    <span className="font-semibold">{c.code}</span> · {c.name}
                  </span>
                </label>
              ))}
            </div>
          )}
          {err.classIds ? (
            <p role="alert" className="text-sm text-danger">
              {err.classIds}
            </p>
          ) : null}
        </fieldset>
      )}

      <Field name="title" label={f.title} hint={f.titleHint} error={err.title}>
        {(a) => (
          <input
            {...a}
            required
            maxLength={200}
            defaultValue={val('title', assignment?.title)}
            className={ui.input}
          />
        )}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="source" label={f.source} hint={f.sourceHint} error={err.source}>
          {(a) => (
            <input
              {...a}
              maxLength={SOURCE_MAX}
              defaultValue={val('source', assignment?.source)}
              className={ui.input}
            />
          )}
        </Field>
        <Field name="tags" label={f.tags} hint={f.tagsHint} error={err.tags}>
          {(a) => (
            <input
              {...a}
              defaultValue={val('tags', assignment ? formatTags(assignment.tags) : '')}
              className={ui.input}
            />
          )}
        </Field>
      </div>

      <Field
        name="instructions"
        label={f.instructions}
        hint={f.instructionsHint}
        error={err.instructions}
      >
        {(a) => (
          <textarea
            {...a}
            rows={5}
            maxLength={5000}
            defaultValue={val('instructions', assignment?.instructions)}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>

      {editing ? null : (
        <AttachmentFields fileRef={fileRef} errors={err} defaultLinks={val('links')} />
      )}

      <Field name="dueDate" label={f.dueDate} hint={f.dueHint} error={err.dueDate}>
        {(a) => (
          <DateInput
            {...a}
            defaultValue={val('dueDate', assignment?.dueDate)}
            className={`${ui.input} max-w-60`}
          />
        )}
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-semibold">{f.scoring}</legend>
        <div className="flex flex-wrap gap-2">
          {(['scored', 'feedback'] as const).map((k) => (
            <label
              key={k}
              className={`${scoring === k ? ui.btnSoft : ui.btnSecondary} cursor-pointer has-focus-visible:ring-2`}
            >
              <input
                type="radio"
                name="scoring"
                value={k}
                checked={scoring === k}
                onChange={() => setScoring(k)}
                className="sr-only"
              />
              {k === 'scored' ? f.scored : f.feedback}
            </label>
          ))}
        </div>
        {scoring === 'scored' ? (
          <Field name="maxScore" label={f.maxScore} hint={f.maxScoreHint} error={err.maxScore}>
            {(a) => (
              <input
                {...a}
                inputMode="decimal"
                placeholder="10"
                defaultValue={val(
                  'maxScore',
                  assignment?.maxScore != null ? formatScore(assignment.maxScore) : '',
                )}
                className={`${ui.input} max-w-40`}
              />
            )}
          </Field>
        ) : null}
      </fieldset>

      {editing ? null : (
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" name="publish" className="size-5 accent-[var(--color-primary)]" />
          {f.publish}
        </label>
      )}

      <button type="submit" disabled={busy} className={`${ui.btnPrimary} self-start`}>
        {editing ? (pending ? f.saving : f.save) : (progress ?? (pending ? f.creating : f.create))}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
