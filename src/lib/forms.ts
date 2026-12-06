import type { z } from 'zod';

/** Result of a form Server Action (useActionState). */
export type FormState = {
  ok: boolean;
  message: string | null;
  fieldErrors?: Record<string, string>;
  /**
   * What the user typed, returned with field errors: React 19 resets a form
   * after its action runs, so inputs take these back as default values.
   */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false, message: null };

/** Submitted text fields, for re-filling the form after a validation error. */
export function submittedValues(
  formData: FormData,
  keys: readonly string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = formData.get(k);
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

/** Text value of a form field ('' when missing). */
export function formText(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** First error per field, for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_');
    out[key] ??= issue.message;
  }
  return out;
}

/** Trimmed optional text: '' / missing → null. */
export function emptyToNull(s: string | undefined | null): string | null {
  const t = (s ?? '').trim();
  return t === '' ? null : t;
}
