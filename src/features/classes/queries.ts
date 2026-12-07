import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';
import { todayLocalDate } from '@/lib/time';

import { feeRows, toFee } from './fee-rows';
import {
  CLASS_STATUSES,
  feeOn,
  statusesFor,
  type ClassFee,
  type ClassFilter,
  type ClassStatus,
} from './logic';

const row = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  level: z.string().nullable(),
  description: z.string().nullable(),
  capacity: z.number().int().nullable(),
  status: z.enum(CLASS_STATUSES),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  default_location_id: z.uuid().nullable(),
  meeting_url: z.string().nullable(),
  location: z.object({ name: z.string(), is_active: z.boolean() }).nullable(),
  fees: feeRows.optional(),
});

export type ClassItem = {
  id: string;
  code: string;
  name: string;
  level: string | null;
  description: string | null;
  capacity: number | null;
  status: ClassStatus;
  startDate: string | null;
  endDate: string | null;
  locationId: string | null;
  locationName: string | null;
  locationActive: boolean | null;
  /** Online lesson link (OD-39). */
  meetingUrl: string | null;
  /** Fee history (teacher only, OD-36), loaded with the class in one query. */
  fees: ClassFee[];
  /** Fee in force today (VND), null when none is set. */
  currentFee: bigint | null;
};

const toItem = (r: z.infer<typeof row>): ClassItem => {
  const fees = (r.fees ?? []).map(toFee);
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    level: r.level,
    description: r.description,
    capacity: r.capacity,
    status: r.status,
    startDate: r.start_date,
    endDate: r.end_date,
    locationId: r.default_location_id,
    locationName: r.location?.name ?? null,
    locationActive: r.location?.is_active ?? null,
    meetingUrl: r.meeting_url,
    fees,
    currentFee: feeOn(fees, todayLocalDate())?.monthlyFee ?? null,
  };
};

const COLUMNS =
  'id, code, name, level, description, capacity, status, start_date, end_date, default_location_id, meeting_url, location:locations!classes_default_location_id_fkey(name, is_active), fees:class_fees(id, monthly_fee, effective_from, note)';

/** Teacher's class list (RLS: teacher only), filtered by status, newest start first. */
export async function listClasses(filter: ClassFilter): Promise<ClassItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('classes')
    .select(COLUMNS)
    .in('status', [...statusesFor(filter)])
    .order('start_date', { ascending: false, nullsFirst: true })
    .order('code', { ascending: true });
  if (error || !data) return [];
  const rows = checkParse('listClasses', z.array(row), data);
  return rows.success ? rows.data.map(toItem) : [];
}

export async function getClass(id: string): Promise<ClassItem | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('classes').select(COLUMNS).eq('id', id).maybeSingle();
  const r = checkParse('getClass', row, data);
  return r.success ? toItem(r.data) : null;
}

export type LocationOption = { id: string; name: string; isActive: boolean };

/** Active locations, plus the class's current one even if it was deactivated. */
export async function locationOptions(currentId: string | null = null): Promise<LocationOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('locations').select('id, name, is_active');
  const rows = checkParse(
    'locationOptions',
    z.array(z.object({ id: z.uuid(), name: z.string(), is_active: z.boolean() })),
    data ?? [],
  );
  if (!rows.success) return [];
  return rows.data
    .filter((l) => l.is_active || l.id === currentId)
    .map((l) => ({ id: l.id, name: l.name, isActive: l.is_active }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}
