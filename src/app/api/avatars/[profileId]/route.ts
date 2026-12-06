import { z } from 'zod';

import { createClient } from '@/lib/supabase/server';

/**
 * Serves an avatar (OD-31). Everything runs under the caller's session, so RLS
 * decides: the teacher sees every avatar, a student only their own; anyone
 * else gets 404. Nothing is public and no URL outlives the session.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await ctx.params;
  if (!z.uuid().safeParse(profileId).success) return notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('avatar_path')
    .eq('id', profileId)
    .maybeSingle();
  const path = (profile as { avatar_path: string | null } | null)?.avatar_path;
  if (!path) return notFound();

  const { data: file, error } = await supabase.storage.from('avatars').download(path);
  if (error || !file) return notFound();

  return new Response(file, {
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      // The URL carries the file id (?v=…), so a new avatar gets a new URL.
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function notFound() {
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
