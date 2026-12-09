'use client';

import { useActionState, useState } from 'react';

import { Field } from '@/components/shared/field';
import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { gradeSubmission, releaseResults, reopenSubmission } from '../actions';
import { formatScore } from '../logic';

const g = vi.assignments.grading;
const r = vi.assignments.release;

/**
 * Teacher: score (scored assignment, required) and feedback (optional; required
 * when the assignment is feedback-only) for one submission (OD-11, AC8.4).
 * A saved grade shows as text with "Sửa" and "Cho nộp lại".
 */
export function GradeForm({
  assignmentId,
  submissionId,
  maxScore,
  score,
  feedback,
  graded,
}: {
  assignmentId: string;
  submissionId: string;
  maxScore: number | null;
  score: number | null;
  feedback: string | null;
  graded: boolean;
}) {
  const [state, action, pending] = useActionState(gradeSubmission, initialFormState);
  // The form opens for an ungraded submission, or after "Sửa" until a save works.
  const [editingFrom, setEditingFrom] = useState<FormState | null>(null);
  const editing = editingFrom !== null && (state === editingFrom || !state.ok);
  const scored = maxScore !== null;
  const err = state.fieldErrors ?? {};
  const val = (k: string, fallback: string) => state.values?.[k] ?? fallback;
  const idPrefix = `g-${submissionId}`;

  if (graded && !editing) {
    return (
      <div className="flex flex-col gap-2 rounded-control bg-brand-soft/60 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="font-bold text-brand-ink">
            {scored && score !== null
              ? `${g.score}: ${g.scoreOf(formatScore(score), formatScore(maxScore))}`
              : g.feedbackGiven}
          </p>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditingFrom(state)} className={ui.btnSecondary}>
              {g.edit}
            </button>
            <ReopenForm assignmentId={assignmentId} submissionId={submissionId} />
          </span>
        </div>
        {feedback ? (
          <p className="text-[15px] break-words whitespace-pre-line">{feedback}</p>
        ) : null}
        <FormMessage state={state} />
      </div>
    );
  }

  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-3 rounded-control bg-background p-3"
    >
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="submissionId" value={submissionId} />
      <input type="hidden" name="scored" value={scored ? 'true' : 'false'} />
      {scored ? (
        <Field
          name="score"
          idPrefix={idPrefix}
          label={g.score}
          hint={g.scoreHint(formatScore(maxScore))}
          error={err.score}
        >
          {(a) => (
            <input
              {...a}
              inputMode="decimal"
              defaultValue={val('score', score !== null ? formatScore(score) : '')}
              className={`${ui.input} max-w-32`}
            />
          )}
        </Field>
      ) : null}
      <Field
        name="feedback"
        idPrefix={idPrefix}
        label={g.feedback}
        hint={scored ? g.feedbackOptional : g.feedbackRequiredHint}
        error={err.feedback}
      >
        {(a) => (
          <textarea
            {...a}
            rows={3}
            maxLength={5000}
            defaultValue={val('feedback', feedback ?? '')}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={ui.btnPrimary}>
          {pending ? g.saving : scored ? g.save : g.saveFeedback}
        </button>
        {editing ? (
          <button type="button" onClick={() => setEditingFrom(null)} className={ui.btnSecondary}>
            {vi.common.cancel}
          </button>
        ) : null}
      </div>
      <FormMessage state={state.ok ? initialFormState : state} />
    </form>
  );
}

function ReopenForm({
  assignmentId,
  submissionId,
}: {
  assignmentId: string;
  submissionId: string;
}) {
  const [state, action, pending] = useActionState(reopenSubmission, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(g.reopenConfirm)) ev.preventDefault();
      }}
    >
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="submissionId" value={submissionId} />
      <button type="submit" disabled={pending} className={ui.btnSecondary}>
        {g.reopen}
      </button>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}

/** "Chấm xong": students see the results of the whole assignment. */
export function ReleaseForm({
  assignmentId,
  releasedAtText,
}: {
  assignmentId: string;
  releasedAtText: string | null;
}) {
  const [state, action, pending] = useActionState(releaseResults, initialFormState);
  if (releasedAtText) {
    return (
      <div className="flex flex-col gap-3">
        <p className={ui.hint}>{r.released(releasedAtText)}</p>
        <FormMessage state={state} />
      </div>
    );
  }
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(r.confirm)) ev.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <p className={ui.hint}>{r.pending}</p>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <button type="submit" disabled={pending} className={`${ui.btnPrimary} self-start`}>
        {r.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
