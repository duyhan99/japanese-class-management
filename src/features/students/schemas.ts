import { z } from 'zod';

import { vi } from '@/lib/i18n/vi';
import { todayLocalDate } from '@/lib/time';

import { dateOfBirthProblem, normalizeName, normalizePhone } from './logic';

const e = vi.students.errors;

const optionalText = z
  .string()
  .optional()
  .transform((s) => (s ?? '').trim());

/** Teacher's student form (create and edit). Empty optional fields become null. */
export const studentFormSchema = z
  .object({
    fullName: z.string().transform(normalizeName).pipe(z.string().min(1, e.name).max(100, e.name)),
    email: optionalText.pipe(
      z
        .union([z.literal(''), z.email(e.email).max(254, e.email)])
        .transform((v) => v.toLowerCase()),
    ),
    phone: optionalText,
    dateOfBirth: optionalText,
    notes: optionalText.pipe(z.string().max(2000, e.notes)),
    createAccount: z
      .string()
      .optional()
      .transform((v) => v === 'on'),
  })
  .transform((v, ctx) => {
    const phone = normalizePhone(v.phone);
    if (phone === 'invalid') ctx.addIssue({ code: 'custom', path: ['phone'], message: e.phone });

    let dateOfBirth: string | null = null;
    if (v.dateOfBirth) {
      const problem = dateOfBirthProblem(v.dateOfBirth, todayLocalDate());
      if (problem)
        ctx.addIssue({
          code: 'custom',
          path: ['dateOfBirth'],
          message:
            problem === 'invalid' ? e.dobInvalid : problem === 'future' ? e.dobFuture : e.dobAge,
        });
      else dateOfBirth = v.dateOfBirth;
    }

    if (v.createAccount && !v.email)
      ctx.addIssue({ code: 'custom', path: ['email'], message: e.emailRequired });

    return {
      fullName: v.fullName,
      email: v.email || null,
      phone: phone === 'invalid' ? null : phone,
      dateOfBirth,
      notes: v.notes || null,
      createAccount: v.createAccount,
    };
  });

export type StudentFormValues = z.output<typeof studentFormSchema>;

export const studentIdSchema = z.uuid();

export const loginEmailSchema = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.email(e.email).max(254, e.email));

export const myNameSchema = z
  .string()
  .transform(normalizeName)
  .pipe(z.string().min(1, e.name).max(100, e.name));

/** First field error per field, for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_');
    out[key] ??= issue.message;
  }
  return out;
}
