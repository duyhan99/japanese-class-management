import { z } from 'zod';

export const createStudentAccountSchema = z.object({
  fullName: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(1).max(100)),
  email: z
    .string()
    .transform((s) => s.trim().toLowerCase())
    .pipe(z.email().max(254)),
});

export const profileIdSchema = z.object({
  profileId: z.uuid(),
});

export const setActiveSchema = z.object({
  profileId: z.uuid(),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});
