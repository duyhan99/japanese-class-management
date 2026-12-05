import { redirect } from 'next/navigation';

import { CHANGE_PASSWORD_PATH, LOGIN_PATH, homePathForRole } from '@/features/auth/logic';
import { getCurrentUser } from '@/lib/auth/session';

// "/" only routes: signed-in users go to their role's home (AC2.1), others to sign-in.
export default async function RootPage() {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  redirect(user.mustChangePassword ? CHANGE_PASSWORD_PATH : homePathForRole(user.role));
}
