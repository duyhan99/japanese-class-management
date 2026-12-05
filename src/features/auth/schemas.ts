import { z } from 'zod';

import { PASSWORD_MAX_LENGTH } from './logic';

export const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
  next: z.string().max(500).nullish(),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const changePasswordSchema = z.object({
  password: z.string().max(PASSWORD_MAX_LENGTH * 4),
  confirm: z.string().max(PASSWORD_MAX_LENGTH * 4),
});
