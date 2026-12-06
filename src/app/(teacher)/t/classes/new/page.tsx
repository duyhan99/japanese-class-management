import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { ClassForm } from '@/features/classes/components/class-form';
import { locationOptions } from '@/features/classes/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewClassPage() {
  const [, locations] = await Promise.all([requireRole('teacher'), locationOptions()]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/classes" className="text-sm">
        {vi.classes.back}
      </Link>
      <h1 className="text-3xl font-bold">{vi.classes.newTitle}</h1>
      <section className={`${ui.card} p-5 md:p-6`}>
        <ClassForm locations={locations} />
      </section>
    </div>
  );
}
