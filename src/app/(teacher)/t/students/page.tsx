import { AccountStatusBadge } from '@/components/shared/status-badge';
import { ui } from '@/components/ui/styles';
import { AccountRowActions } from '@/features/accounts/components/account-row-actions';
import { CreateStudentForm } from '@/features/accounts/components/create-student-form';
import { listStudentAccounts } from '@/features/accounts/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// Phase 2: account provisioning only (OD-14). Full student records come in Phase 3.
export default async function StudentAccountsPage() {
  await requireRole('teacher');
  const rows = await listStudentAccounts();

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{vi.accounts.title}</h1>
        <p className="max-w-2xl text-muted-foreground">{vi.accounts.intro}</p>
      </div>

      <CreateStudentForm />

      <section className={`${ui.card} flex flex-col gap-2 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.accounts.list.heading}</h2>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">{vi.accounts.list.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li
                key={r.studentId}
                className="flex flex-col gap-3 py-4 md:flex-row md:items-start md:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{r.fullName}</p>
                  <p className="text-sm break-all text-muted-foreground">{r.email ?? '—'}</p>
                  <div className="mt-2">
                    <AccountStatusBadge status={r.status} />
                  </div>
                </div>
                {r.profileId ? (
                  <AccountRowActions profileId={r.profileId} status={r.status} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
