import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

const row = z.object({
  id: z.uuid(),
  name: z.string(),
  address: z.string().nullable(),
  map_url: z.string().nullable(),
  notes: z.string().nullable(),
  is_active: z.boolean(),
});

export type Location = {
  id: string;
  name: string;
  address: string | null;
  mapUrl: string | null;
  notes: string | null;
  isActive: boolean;
};

const toLocation = (r: z.infer<typeof row>): Location => ({
  id: r.id,
  name: r.name,
  address: r.address,
  mapUrl: r.map_url,
  notes: r.notes,
  isActive: r.is_active,
});

const COLUMNS = 'id, name, address, map_url, notes, is_active';

/** All locations (RLS: teacher only), active first, then by name. */
export async function listLocations(): Promise<Location[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('locations').select(COLUMNS);
  if (error || !data) return [];
  const rows = checkParse('listLocations', z.array(row), data);
  if (!rows.success) return [];
  return rows.data
    .map(toLocation)
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name, 'vi'));
}

export async function getLocation(id: string): Promise<Location | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('locations').select(COLUMNS).eq('id', id).maybeSingle();
  const r = checkParse('getLocation', row, data);
  return r.success ? toLocation(r.data) : null;
}
