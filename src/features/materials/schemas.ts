import { z } from 'zod';

import { isHttpsUrl } from '@/features/locations/logic';
import { vi } from '@/lib/i18n/vi';

import { MATERIAL_MAX_BYTES } from './logic';

const e = vi.materials.errors;

const title = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(1, e.title).max(200, e.title));

const description = z
  .string()
  .optional()
  .transform((s) => (s ?? '').trim())
  .pipe(z.string().max(2000, e.description))
  .transform((s) => (s === '' ? null : s));

export const classIdsSchema = z.array(z.uuid(e.classes)).max(100, e.classes);

/** Title, description and classes (create and edit). */
export const materialInfoSchema = z.object({
  title,
  description,
  classIds: classIdsSchema,
});

export const linkSchema = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => isHttpsUrl(s), e.url);

/** File fields sent back after a direct upload (prepareMaterialUpload). */
export const uploadedFileSchema = z.object({
  materialId: z.uuid(),
  path: z.string().min(1).max(300),
  fileName: z.string().trim().min(1).max(200),
  size: z.coerce.number().int().min(1).max(MATERIAL_MAX_BYTES),
});

export const prepareUploadSchema = z.object({
  name: z.string(),
  size: z.number(),
});

export const materialIdSchema = z.uuid();

export const MATERIAL_FIELDS = ['title', 'description', 'url'] as const;
