import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type EnrollableClass = { id: string; code: string; name: string; seatsLeft: number | null };

/**
 * Classes the Teacher can place new students in (open or running, as direct
 * enrollment allows, OD-22) with the seats left. Two reads, RLS: teacher only.
 */
export async function enrollableClasses(): Promise<EnrollableClass[]> {
  const supabase = await createClient();
  const [classes, active] = await Promise.all([
    supabase
      .from('classes')
      .select('id, code, name, capacity')
      .in('status', ['open', 'in_progress'])
      .order('code', { ascending: true }),
    supabase.from('enrollments').select('class_id').eq('status', 'active'),
  ]);
  if (classes.error || !classes.data) return [];
  const used = new Map<string, number>();
  for (const e of (active.data ?? []) as { class_id: string }[])
    used.set(e.class_id, (used.get(e.class_id) ?? 0) + 1);
  return (
    classes.data as { id: string; code: string; name: string; capacity: number | null }[]
  ).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    seatsLeft: c.capacity === null ? null : Math.max(0, c.capacity - (used.get(c.id) ?? 0)),
  }));
}
