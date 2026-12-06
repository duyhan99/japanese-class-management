import { z } from 'zod';

export const uuidSchema = z.uuid();

/** Hidden "allow over capacity" flag from the confirmation button (OD-07). */
export const allowOverSchema = z
  .union([z.literal('1'), z.literal(''), z.null()])
  .transform((v) => v === '1');
