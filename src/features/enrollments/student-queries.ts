import 'server-only';

import { z } from 'zod';

import { CLASS_STATUSES, type ClassStatus } from '@/features/classes/logic';
import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import {
  ENROLLMENT_STATUSES,
  REQUEST_STATUSES,
  type EnrollmentStatus,
  type RequestStatus,
} from './logic';

/**
 * Student side (Phase 4b). Students cannot read classes or locations; these
 * SECURITY DEFINER functions return only the OD-21 fields (never a fee, OD-36).
 */

export type CatalogItem = {
  id: string;
  code: string;
  name: string;
  level: string | null;
  description: string | null;
  status: ClassStatus;
  startDate: string | null;
  endDate: string | null;
  locationName: string | null;
  locationAddress: string | null;
  locationMapUrl: string | null;
  hasSeats: boolean;
  isEnrolled: boolean;
  requestId: string | null;
  requestStatus: RequestStatus | null;
  requestReason: string | null;
};

const catalogRow = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  level: z.string().nullable(),
  description: z.string().nullable(),
  status: z.enum(CLASS_STATUSES),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  location_name: z.string().nullable(),
  location_address: z.string().nullable(),
  location_map_url: z.string().nullable(),
  has_seats: z.boolean(),
  is_enrolled: z.boolean(),
  my_request_id: z.uuid().nullable(),
  my_request_status: z.enum(REQUEST_STATUSES).nullable(),
  my_request_reason: z.string().nullable(),
});

export async function getCatalog(): Promise<CatalogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_class_catalog');
  if (error || !data) return [];
  const rows = checkParse('getCatalog', z.array(catalogRow), data);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    level: r.level,
    description: r.description,
    status: r.status,
    startDate: r.start_date,
    endDate: r.end_date,
    locationName: r.location_name,
    locationAddress: r.location_address,
    locationMapUrl: r.location_map_url,
    hasSeats: r.has_seats,
    isEnrolled: r.is_enrolled,
    requestId: r.my_request_id,
    requestStatus: r.my_request_status,
    requestReason: r.my_request_reason,
  }));
}

export type MyClass = {
  enrollmentId: string;
  status: EnrollmentStatus;
  from: string;
  until: string | null;
  classId: string;
  code: string;
  name: string;
  level: string | null;
  classStatus: ClassStatus;
  startDate: string | null;
  endDate: string | null;
  locationName: string | null;
  locationAddress: string | null;
  locationMapUrl: string | null;
};

const myClassRow = z.object({
  enrollment_id: z.uuid(),
  enrollment_status: z.enum(ENROLLMENT_STATUSES),
  enrolled_from: z.string(),
  enrolled_until: z.string().nullable(),
  class_id: z.uuid(),
  code: z.string(),
  name: z.string(),
  level: z.string().nullable(),
  class_status: z.enum(CLASS_STATUSES),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  location_name: z.string().nullable(),
  location_address: z.string().nullable(),
  location_map_url: z.string().nullable(),
});

/** The student's classes, active first; withdrawn/completed stay as history (OD-08). */
export async function getMyClasses(): Promise<MyClass[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_classes');
  if (error || !data) return [];
  const rows = checkParse('getMyClasses', z.array(myClassRow), data);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    enrollmentId: r.enrollment_id,
    status: r.enrollment_status,
    from: r.enrolled_from,
    until: r.enrolled_until,
    classId: r.class_id,
    code: r.code,
    name: r.name,
    level: r.level,
    classStatus: r.class_status,
    startDate: r.start_date,
    endDate: r.end_date,
    locationName: r.location_name,
    locationAddress: r.location_address,
    locationMapUrl: r.location_map_url,
  }));
}
