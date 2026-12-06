'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getActiveTeacher } from '@/lib/auth/session';
import { fieldErrors, formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import { LOCATION_FIELDS, locationFormSchema, locationIdSchema } from './schemas';

/** Locations (Phase 3b). Teacher only (RLS); nobody deletes — deactivate instead. */

const LIST = '/t/locations';
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.locations.errors;

function parse(formData: FormData) {
  return locationFormSchema.safeParse(
    Object.fromEntries(LOCATION_FIELDS.map((k) => [k, formText(formData, k)])),
  );
}

async function createLocationImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, LOCATION_FIELDS);
  const parsed = parse(formData);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(parsed.error), values };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('locations')
    .insert({ name: v.name, address: v.address, map_url: v.mapUrl, notes: v.notes })
    .select('id')
    .single();
  if (error || !data) {
    if (error?.code === '23505')
      return { ok: false, message: null, fieldErrors: { name: e.nameTaken }, values };
    return { ...generic, values };
  }
  revalidatePath(LIST, 'layout');
  redirect(`${LIST}/${(data as { id: string }).id}`);
}

async function updateLocationImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = locationIdSchema.safeParse(formData.get('locationId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, LOCATION_FIELDS);
  const parsed = parse(formData);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(parsed.error), values };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('locations')
    .update({ name: v.name, address: v.address, map_url: v.mapUrl, notes: v.notes })
    .eq('id', id.data)
    .select('id');
  if (error) {
    if (error.code === '23505')
      return { ok: false, message: null, fieldErrors: { name: e.nameTaken }, values };
    return { ...generic, values };
  }
  if (!data?.length) return { ok: false, message: e.notFound };
  revalidatePath(LIST, 'layout');
  revalidatePath('/t/classes', 'layout');
  return { ok: true, message: vi.locations.form.saved };
}

const activeSchema = z.object({
  locationId: locationIdSchema,
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

async function setLocationActiveImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const parsed = activeSchema.safeParse({
    locationId: formData.get('locationId'),
    active: formData.get('active'),
  });
  if (!parsed.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('locations')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.locationId)
    .select('name');
  if (error) return generic;
  const name = (data as { name: string }[] | null)?.[0]?.name;
  if (!name) return { ok: false, message: e.notFound };
  revalidatePath(LIST, 'layout');
  revalidatePath('/t/classes', 'layout');
  const a = vi.locations.active;
  return { ok: true, message: parsed.data.active ? a.reactivated(name) : a.deactivated(name) };
}

export async function createLocation(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('createLocation', generic, () => createLocationImpl(formData));
}

export async function updateLocation(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('updateLocation', generic, () => updateLocationImpl(formData));
}

export async function setLocationActive(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('setLocationActive', generic, () => setLocationActiveImpl(formData));
}
