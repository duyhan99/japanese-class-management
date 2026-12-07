import 'server-only';

import { z } from 'zod';

import { CLASS_STATUSES, type ClassStatus } from '@/features/classes/logic';
import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { MATERIAL_KINDS, type MaterialKind } from './logic';

const classRef = z.object({ id: z.uuid(), code: z.string(), name: z.string() });

const row = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  kind: z.enum(MATERIAL_KINDS),
  url: z.string().nullable(),
  file_name: z.string().nullable(),
  size_bytes: z.number().int().nullable(),
  is_published: z.boolean(),
  published_at: z.string().nullable(),
  created_at: z.string(),
  shares: z.array(z.object({ class: classRef.nullable() })),
});

export type MaterialItem = {
  id: string;
  title: string;
  description: string | null;
  kind: MaterialKind;
  url: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  classes: { id: string; code: string; name: string }[];
};

const COLUMNS =
  'id, title, description, kind, url, file_name, size_bytes, is_published, published_at, created_at, shares:material_classes(class:classes(id, code, name))';

const toItem = (r: z.infer<typeof row>): MaterialItem => ({
  id: r.id,
  title: r.title,
  description: r.description,
  kind: r.kind,
  url: r.url,
  fileName: r.file_name,
  sizeBytes: r.size_bytes,
  isPublished: r.is_published,
  publishedAt: r.published_at,
  createdAt: r.created_at,
  classes: r.shares
    .map((s) => s.class)
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .sort((a, b) => a.code.localeCompare(b.code)),
});

/** Teacher: every material, newest first, with the classes it is shared with. */
export async function listMaterials(): Promise<MaterialItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('materials')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  const rows = checkParse('listMaterials', z.array(row), data ?? []);
  return rows.success ? rows.data.map(toItem) : [];
}

/** Teacher: one material, null when not found. */
export async function getMaterial(id: string): Promise<MaterialItem | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('materials').select(COLUMNS).eq('id', id).maybeSingle();
  const r = checkParse('getMaterial', row, data);
  return r.success ? toItem(r.data) : null;
}

export type ShareableClass = { id: string; code: string; name: string; status: ClassStatus };

/** Teacher: classes a material can be shared with (not archived). */
export async function shareableClasses(): Promise<ShareableClass[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('classes')
    .select('id, code, name, status')
    .neq('status', 'archived')
    .order('code', { ascending: true });
  const rows = checkParse(
    'shareableClasses',
    z.array(classRef.extend({ status: z.enum(CLASS_STATUSES) })),
    data ?? [],
  );
  return rows.success ? rows.data : [];
}

const myRow = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  kind: z.enum(MATERIAL_KINDS),
  url: z.string().nullable(),
  file_name: z.string().nullable(),
  mime_type: z.string().nullable(),
  size_bytes: z.number().int().nullable(),
  published_at: z.string().nullable(),
  class_codes: z.array(z.string()),
});

export type MyMaterial = {
  id: string;
  title: string;
  description: string | null;
  kind: MaterialKind;
  url: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  publishedAt: string | null;
  classCodes: string[];
};

/** Student: published materials of their active classes (OD-40). */
export async function getMyMaterials(): Promise<MyMaterial[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_materials');
  if (error || !data) return [];
  const rows = checkParse('getMyMaterials', z.array(myRow), data);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    kind: r.kind,
    url: r.url,
    fileName: r.file_name,
    sizeBytes: r.size_bytes,
    publishedAt: r.published_at,
    classCodes: r.class_codes,
  }));
}
