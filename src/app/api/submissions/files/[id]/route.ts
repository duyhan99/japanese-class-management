import { NextResponse } from 'next/server';
import { z } from 'zod';

import { createClient } from '@/lib/supabase/server';

/**
 * Downloads a submitted homework file (Phase 8c, OD-11). Runs under the
 * caller's session: get_submission_file() returns the file only to the teacher
 * or to the student who submitted it, and Storage signs the URL only when its
 * own policy agrees. The browser downloads straight from Storage with a URL
 * that expires in 60 seconds.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_submission_file', { p_file: id }).maybeSingle();
  const file = data as { storage_path: string | null; file_name: string | null } | null;
  if (!file?.storage_path) return notFound();

  const { data: signed, error } = await supabase.storage
    .from('submissions')
    .createSignedUrl(file.storage_path, 60);
  if (error || !signed?.signedUrl) return notFound();

  // Same as the materials route: set `download` here to avoid double encoding.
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
