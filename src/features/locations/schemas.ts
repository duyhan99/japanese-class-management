import { z } from 'zod';

import { vi } from '@/lib/i18n/vi';

import { isHttpsUrl, normalizeLocationName } from './logic';

const e = vi.locations.errors;

const optional = (max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((s) => (s ?? '').trim())
    .pipe(z.string().max(max, message))
    .transform((s) => (s === '' ? null : s));

export const locationFormSchema = z.object({
  name: z
    .string()
    .transform(normalizeLocationName)
    .pipe(z.string().min(1, e.name).max(100, e.name)),
  address: optional(300, e.address),
  mapUrl: optional(2000, e.mapUrl).refine((v) => v === null || isHttpsUrl(v), e.mapUrl),
  notes: optional(1000, e.notes),
});

export type LocationFormValues = z.output<typeof locationFormSchema>;

export const LOCATION_FIELDS = ['name', 'address', 'mapUrl', 'notes'] as const;

export const locationIdSchema = z.uuid();
