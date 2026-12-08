import { z } from 'zod';

import { vi } from '@/lib/i18n/vi';
import { isLocalTimeString, zonedToInstant } from '@/lib/time';

import { DEFAULT_MAX_SCORE, parseScore, SUBMISSION_MAX_FILES } from './logic';

const e = vi.assignments.errors;

const title = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(1, e.title).max(200, e.title));

const instructions = z
  .string()
  .optional()
  .transform((s) => (s ?? '').trim())
  .pipe(z.string().max(5000, e.instructions))
  .transform((s) => (s === '' ? null : s));

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Title, instructions, optional due date (+ time, default 23:59, Viet Nam
 * time) and scoring: a maximum score (default 10) or feedback only (OD-11).
 */
export const assignmentInfoSchema = z
  .object({
    title,
    instructions,
    dueDate: z.string().trim(),
    dueTime: z.string().trim(),
    scoring: z.enum(['scored', 'feedback']),
    maxScore: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (v.dueDate !== '' && (!DATE.test(v.dueDate) || Number.isNaN(Date.parse(v.dueDate))))
      ctx.addIssue({ code: 'custom', path: ['dueDate'], message: e.dueDate });
    if (v.dueTime !== '' && !isLocalTimeString(v.dueTime))
      ctx.addIssue({ code: 'custom', path: ['dueTime'], message: e.dueTime });
    if (v.scoring === 'scored' && v.maxScore !== '') {
      const n = parseScore(v.maxScore);
      if (n === null || n < 0.5 || n > 1000)
        ctx.addIssue({ code: 'custom', path: ['maxScore'], message: e.maxScore });
    }
  })
  .transform((v) => ({
    title: v.title,
    instructions: v.instructions,
    dueAt:
      v.dueDate === ''
        ? null
        : zonedToInstant(v.dueDate, v.dueTime === '' ? '23:59' : v.dueTime).toISOString(),
    maxScore:
      v.scoring === 'feedback'
        ? null
        : v.maxScore === ''
          ? DEFAULT_MAX_SCORE
          : (parseScore(v.maxScore) ?? DEFAULT_MAX_SCORE),
  }));

export const assignmentIdSchema = z.uuid();

export const statusChangeSchema = z.object({
  assignmentId: z.uuid(),
  status: z.enum(['published', 'closed']),
});

export const prepareSubmissionSchema = z.object({
  assignmentId: z.uuid(),
  files: z
    .array(z.object({ name: z.string(), size: z.number() }))
    .min(1)
    .max(SUBMISSION_MAX_FILES),
});

export const submittedFilesSchema = z
  .array(z.object({ path: z.string().min(1).max(300), name: z.string().trim().min(1).max(200) }))
  .max(SUBMISSION_MAX_FILES);

export const ASSIGNMENT_FIELDS = [
  'classId',
  'title',
  'instructions',
  'dueDate',
  'dueTime',
  'scoring',
  'maxScore',
] as const;
