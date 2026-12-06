import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { ExportLink } from '@/features/exports/components/export-link';
import { listClasses } from '@/features/classes/queries';
import { AddTuitionForm } from '@/features/tuition/components/add-tuition-form';
import { DueDayForm } from '@/features/tuition/components/due-day-form';
import { GenerateTuitionForm } from '@/features/tuition/components/generate-tuition-form';
import { TuitionActions } from '@/features/tuition/components/tuition-actions';
import { TuitionStatusBadge } from '@/features/tuition/components/tuition-status-badge';
import {
  addMonths,
  isMonth,
  isOutstanding,
  monthAllowed,
  monthOfDate,
  totals,
  tuitionStatus,
  type TuitionStatus,
} from '@/features/tuition/logic';
import {
  enrollmentOptions,
  getDueDay,
  listMonth,
  listUnsettled,
  type TuitionItem,
} from '@/features/tuition/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import {
  currentBillingMonth,
  formatBillingMonth,
  formatLocalDate,
  todayLocalDate,
} from '@/lib/time';

const t = vi.tuition;

type Row = TuitionItem & { status: TuitionStatus };

function basisText(r: TuitionItem): string | null {
  if (r.feeBasis === 'prorated') return t.basis.prorated(r.calcNote);
  if (r.feeBasis === 'manual')
    return r.calcNote ? `${t.basis.manual}: ${r.calcNote}` : t.basis.manual;
  return r.calcNote;
}

/** Teacher tuition page (Phase 7): what is owed, one month's records, generation, settings. */
export default async function TuitionPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  const raw = (await searchParams).month;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  const current = currentBillingMonth();
  const month = asked && isMonth(asked) ? asked : current;
  const today = todayLocalDate();

  // One parallel round with the auth check (OD-35: every round trip counts; RLS guards the reads).
  const [, records, unsettled, dueDay, classes, billable] = await Promise.all([
    requireRole('teacher'),
    listMonth(month),
    listUnsettled(current),
    getDueDay(),
    listClasses('current'),
    enrollmentOptions(month),
  ]);
  const billed = new Set(records.map((r) => r.enrollmentId));
  const options = billable.filter((o) => !billed.has(o.id));
  const withStatus = (r: TuitionItem): Row => ({ ...r, status: tuitionStatus(r, today) });
  const rows = records.map(withStatus);
  const owed = unsettled.map(withStatus).filter((r) => isOutstanding(r.status));
  const sum = totals(rows);
  const byClass = new Map<string, Row[]>();
  for (const r of rows) byClass.set(r.classId, [...(byClass.get(r.classId) ?? []), r]);
  const canGenerate = monthAllowed(month, current);
  const link = (m: string) => `/t/tuition?month=${m}`;

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-2xl text-muted-foreground">{t.intro}</p>
      </div>

      <section aria-labelledby="owed" className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
        <h2 id="owed" className="text-lg font-bold">
          {t.outstanding.heading(owed.length)}
        </h2>
        {owed.length === 0 ? (
          <p className="text-muted-foreground">{t.outstanding.empty}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{t.outstanding.intro}</p>
            <ul className="divide-y divide-border">
              {owed.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="flex-1">
                    <span className="font-semibold">{r.studentName}</span> · {r.classCode} ·{' '}
                    {t.month(formatBillingMonth(monthOfDate(r.billingMonth)))} ·{' '}
                    {formatVnd(r.amountDue)}
                  </span>
                  <TuitionStatusBadge status={r.status} />
                  <Link href={link(monthOfDate(r.billingMonth))} className="text-sm">
                    {t.outstanding.open}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="month" className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="month" className="text-lg font-bold">
            {t.month(formatBillingMonth(month))}
          </h2>
          <nav className="flex flex-wrap gap-2">
            <Link
              href={link(addMonths(month, -1))}
              className={`${ui.btnSecondary} h-9 no-underline`}
            >
              {t.prev}
            </Link>
            {month === current ? null : (
              <Link href="/t/tuition" className={`${ui.btnSoft} h-9 no-underline`}>
                {t.thisMonth}
              </Link>
            )}
            <Link
              href={link(addMonths(month, 1))}
              className={`${ui.btnSecondary} h-9 no-underline`}
            >
              {t.next}
            </Link>
          </nav>
          <ExportLink href={`/api/exports/tuition?month=${month}`} />
        </div>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">{t.empty}</p>
        ) : (
          <>
            <p className="text-sm font-semibold">
              {t.totals(formatVnd(sum.due), formatVnd(sum.paid), formatVnd(sum.outstanding))}
            </p>
            {[...byClass.values()].map((list) => (
              <div key={list[0]!.classId} className="flex flex-col">
                <h3 className="font-bold">
                  <Link href={`/t/classes/${list[0]!.classId}`}>
                    {list[0]!.classCode} · {list[0]!.className}
                  </Link>
                </h3>
                <ul className="divide-y divide-border">
                  {list.map((r) => {
                    const basis = basisText(r);
                    return (
                      <li key={r.id} className="flex flex-col gap-1.5 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/t/students/${r.studentId}`} className="font-semibold">
                            {r.studentName}
                          </Link>
                          <span className={r.status === 'waived' ? 'line-through' : ''}>
                            {formatVnd(r.amountDue)}
                          </span>
                          <TuitionStatusBadge status={r.status} />
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {r.dueDate ? t.due(formatLocalDate(r.dueDate)) : t.noDue}
                          {basis ? ` · ${basis}` : ''}
                        </span>
                        {r.isWaived && r.waivedReason ? (
                          <span className="text-sm">{t.waive.because(r.waivedReason)}</span>
                        ) : null}
                        {r.payment ? (
                          <span className="text-sm text-success">
                            {t.pay.line(
                              formatLocalDate(r.payment.paidOn),
                              t.method[r.payment.method],
                            )}
                            {r.payment.reference ? ` · ${r.payment.reference}` : ''}
                            {r.payment.note ? ` · ${r.payment.note}` : ''}
                          </span>
                        ) : null}
                        {r.voided.map((p) => (
                          <span key={p.id} className="text-sm text-muted-foreground line-through">
                            {t.pay.voided(formatLocalDate(p.paidOn), p.voidReason ?? '')}
                          </span>
                        ))}
                        {r.classArchived ? null : (
                          <TuitionActions
                            tuitionId={r.id}
                            billingMonth={r.billingMonth}
                            status={r.status}
                            amount={formatVnd(r.amountDue)}
                            amountDigits={r.amountDue.toString()}
                            dueDate={r.dueDate}
                            paymentId={r.payment?.id ?? null}
                            today={today}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </>
        )}
      </section>

      {canGenerate ? (
        <section className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
          <h2 className="text-lg font-bold">
            {t.generate.heading} {formatBillingMonth(month)}
          </h2>
          <p className="text-sm text-muted-foreground">{t.generate.intro}</p>
          <GenerateTuitionForm
            key={month}
            month={month}
            classes={classes
              .filter((c) => c.status === 'open' || c.status === 'in_progress')
              .map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
          />
        </section>
      ) : null}

      {canGenerate ? (
        <section className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
          <h2 className="text-lg font-bold">{t.add.heading}</h2>
          <p className="text-sm text-muted-foreground">{t.add.intro}</p>
          <AddTuitionForm key={month} month={month} options={options} />
        </section>
      ) : null}

      <section className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{t.settings.heading}</h2>
        <p>{t.settings.current(dueDay)}</p>
        <p className="text-sm text-muted-foreground">{t.settings.hint}</p>
        <DueDayForm day={dueDay} />
      </section>
    </div>
  );
}
