import { z } from 'zod';

import { isHttpsUrl } from '@/features/locations/logic';
import { vi } from '@/lib/i18n/vi';

import {
  CLASS_CODE_RE,
  CLASS_STATUSES,
  endBeforeStart,
  isLocalDate,
  normalizeClassCode,
  parseCapacity,
} from './logic';

const e = vi.classes.errors;

const optional = (max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((s) => (s ?? '').trim())
    .pipe(z.string().max(max, message))
    .transform((s) => (s === '' ? null : s));

const optionalDate = z
  .string()
  .optional()
  .transform((s) => (s ?? '').trim())
  .refine((s) => s === '' || isLocalDate(s), e.date)
  .transform((s) => (s === '' ? null : s));

export const classFormSchema = z
  .object({
    code: z.string().transform(normalizeClassCode).pipe(z.string().regex(CLASS_CODE_RE, e.code)),
    name: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .pipe(z.string().min(1, e.name).max(100, e.name)),
    level: optional(50, e.level),
    description: optional(2000, e.description),
    capacity: z
      .string()
      .optional()
      .transform((s, ctx) => {
        const c = parseCapacity(s ?? '');
        if (c === 'invalid') {
          ctx.addIssue({ code: 'custom', message: e.capacity });
          return z.NEVER;
        }
        return c;
      }),
    startDate: optionalDate,
    endDate: optionalDate,
    locationId: z
      .string()
      .optional()
      .transform((s) => (s ?? '').trim())
      .pipe(z.union([z.literal(''), z.uuid(e.location)]))
      .transform((s) => (s === '' ? null : s)),
    meetingUrl: optional(500, e.meetingUrl).refine(
      (v) => v === null || isHttpsUrl(v),
      e.meetingUrl,
    ),
  })
  .superRefine((v, ctx) => {
    if (endBeforeStart(v.startDate, v.endDate))
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: e.endBeforeStart });
  });

export type ClassFormValues = z.output<typeof classFormSchema>;

export const CLASS_FIELDS = [
  'code',
  'name',
  'level',
  'description',
  'capacity',
  'startDate',
  'endDate',
  'locationId',
  'meetingUrl',
] as const;

export const classIdSchema = z.uuid();
export const classStatusSchema = z.enum(CLASS_STATUSES);
