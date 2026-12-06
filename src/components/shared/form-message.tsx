import { ui } from '@/components/ui/styles';
import type { FormState } from '@/lib/forms';

/** Success (status) or error (alert) message under a form. */
export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? 'status' : 'alert'} className={state.ok ? ui.alertSuccess : ui.alertError}>
      {state.message}
    </p>
  );
}
