'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { setLocationActive } from '../actions';

/** Deactivate / reactivate a location (no delete: history keeps it). */
export function LocationActiveForm({
  locationId,
  active,
}: {
  locationId: string;
  active: boolean;
}) {
  const [state, action, pending] = useActionState(setLocationActive, initialFormState);
  const a = vi.locations.active;
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-muted-foreground">{active ? a.activeNote : a.inactiveNote}</p>
      <input type="hidden" name="locationId" value={locationId} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      <button type="submit" disabled={pending} className={`${ui.btnSecondary} self-start`}>
        {active ? a.deactivate : a.reactivate}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
