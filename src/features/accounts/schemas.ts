import { z } from 'zod';

export const profileIdSchema = z.object({
  profileId: z.uuid(),
});

export const setActiveSchema = z.object({
  profileId: z.uuid(),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});
