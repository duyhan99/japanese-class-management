import 'server-only';

import { z } from 'zod';

import { toVnd } from '@/lib/money';

import type { ClassFee } from './logic';

const feeRow = z.object({
  id: z.uuid(),
  monthly_fee: z.union([z.number().int(), z.string()]),
  effective_from: z.string(),
  note: z.string().nullable(),
});

export const toFee = (r: z.infer<typeof feeRow>): ClassFee => ({
  id: r.id,
  monthlyFee: toVnd(r.monthly_fee),
  effectiveFrom: r.effective_from,
  note: r.note,
});

export const feeRows = z.array(feeRow);
