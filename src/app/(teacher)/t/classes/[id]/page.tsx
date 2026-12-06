import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ui } from '@/components/ui/styles';
import { ClassForm } from '@/features/classes/components/class-form';
import { ClassStatusBadge } from '@/features/classes/components/class-status-badge';
import { ClassStatusForm } from '@/features/classes/components/class-status-form';
import { isReadOnly } from '@/features/classes/logic';
import { getClass, locationOptions } from '@/features/classes/queries';
import { classIdSchema } from '@/features/classes/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const c = vi.classes;

export default async function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole('teacher');
  const id = classIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [klass, locations] = await Promise.all([getClass(id.data), locationOptions()]);
  if (!klass) notFound();
  // Keep the class's current location in the list even if it was deactivated.
  const options =
    klass.locationId && !locations.some((l) => l.id === klass.locationId)
      ? [
          ...locations,
          {
            id: klass.locationId,
            name: klass.locationName ?? '—',
            isActive: klass.locationActive ?? false,
          },
        ]
      : locations;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/classes" className="text-sm">
        {c.back}
      </Link>
      <div className="flex flex-col gap-2">
        <p className="font-mono text-sm text-muted-foreground">{klass.code}</p>
        <h1 className="text-3xl font-bold break-words">{klass.name}</h1>
        <div>
          <ClassStatusBadge status={klass.status} />
        </div>
      </div>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{c.lifecycle.heading}</h2>
        <ClassStatusForm classId={klass.id} status={klass.status} />
      </section>

      <section className={`${ui.card} p-5 md:p-6`}>
        <ClassForm
          key={klass.status}
          klass={klass}
          locations={options}
          readOnly={isReadOnly(klass.status)}
        />
      </section>
    </div>
  );
}
