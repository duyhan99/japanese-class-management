import { NextResponse } from 'next/server';
import { z } from 'zod';

import { createClient } from '@/lib/supabase/server';

/**
 * Downloads a material file (Phase 8b, OD-40). Everything runs under the
 * caller's session: get_material_file() returns the file only to the teacher
 * or to a student who may read it, and Storage issues the signed URL only when
 * its own policy agrees. The browser is redirected to a URL that expires in
 * 60 seconds and downloads straight from Storage (not through the Worker).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_material_file', { p_material: id }).maybeSingle();
  const file = data as { storage_path: string | null; file_name: string | null } | null;
  if (!file?.storage_path) return notFound();

  const { data: signed, error } = await supabase.storage
    .from('materials')
    .createSignedUrl(file.storage_path, 60);
  if (error || !signed?.signedUrl) return notFound();

  // Added here, not with the `download` option: storage-js runs encodeURI over
  // an already encoded query, so a Vietnamese file name arrived double-encoded.
  const url = new URL(signed.signedUrl);
  url.searchParams.set('download', file.file_name ?? '');

  return NextResponse.redirect(url.toString(), {
    status: 303,
    headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

function notFound() {
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
