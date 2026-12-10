import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { ProgressBar } from '@/components/shared/progress-bar';
import { DialogButton } from '@/components/ui/dialog';
import { classToneBg, ui } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { ExportLink } from '@/features/exports/components/export-link';
import { listClasses } from '@/features/classes/queries';
import { AddTuitionForm } from '@/features/tuition/components/add-tuition-form';
import { BankAccountForm } from '@/features/tuition/components/bank-account-form';
import { DueDayForm } from '@/features/tuition/components/due-day-form';
import { GenerateTuitionForm } from '@/features/tuition/components/generate-tuition-form';
import { TuitionActions } from '@/features/tuition/components/tuition-actions';
import { TuitionStatusBadge } from '@/features/tuition/components/tuition-status-badge';
import {
  addMonths,
  isJustRecorded,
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
  getTuitionSettings,
  listMonth,
  listUnsettled,
  type TuitionItem,
} from '@/features/tuition/queries';
import { bankName } from '@/features/tuition/vietqr';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import {
  currentBillingMonth,
  formatBillingMonth,
  formatLocalDate,
  nowMs,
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
  const [, records, unsettled, settings, classes, billable] = await Promise.all([
    requireRole('teacher'),
    listMonth(month),
    listUnsettled(current),
    getTuitionSettings(),
    listClasses('current'),
    enrollmentOptions(month),
  ]);
  const now = nowMs(); // hanko stamp on a payment recorded seconds ago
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

  const pct = sum.due > 0n ? Number((sum.paid * 100n) / sum.due) : 0;

  return (
    <>
      <PageHeader
        ja={vi.ja.tuition}
        title={t.title}
        intro={t.intro}
        actions={
          <nav aria-label={t.month(formatBillingMonth(month))} className="flex items-center gap-2">
            <Link href={link(addMonths(month, -1))} aria-label={t.prev} className={ui.btnIcon}>
              <Icon name="chevronLeft" />
            </Link>
            <span className="min-w-32 text-center font-bold tabular-nums">
              {t.month(formatBillingMonth(month))}
            </span>
            <Link href={link(addMonths(month, 1))} aria-label={t.next} className={ui.btnIcon}>
              <Icon name="chevronRight" />
            </Link>
            {month === current ? null : (
              <Link href="/t/tuition" className={ui.btnSoft}>
                {t.thisMonth}
              </Link>
            )}
          </nav>
        }
      />

      <section aria-label={t.summary.label} className={`${ui.card} ${ui.cardBody}`}>
        <dl className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ['due', sum.due, 'text-foreground'],
              ['paid', sum.paid, 'text-success'],
              [
                'outstanding',
                sum.outstanding,
                sum.outstanding > 0n ? 'text-danger' : 'text-foreground',
              ],
            ] as const
          ).map(([k, v, tone]) => (
            <div key={k} className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t.summary[k]}</dt>
              <dd className={`text-2xl font-bold tabular-nums ${tone}`}>{formatVnd(v)}</dd>
            </div>
          ))}
        </dl>
        {sum.due > 0n ? (
          <div className="flex flex-col gap-1.5">
            <ProgressBar value={pct} max={100} />
            <p className="text-[13px] text-muted-foreground">{t.summary.progress(pct)}</p>
          </div>
        ) : null}
      </section>

      {canGenerate ? (
        <section className={`${ui.card} ${ui.cardBody}`}>
          <h2 className={ui.cardTitle}>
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

      <div className="flex flex-wrap items-start gap-4">
        <section
          aria-labelledby="month"
          className={`${ui.card} ${ui.cardBody} min-w-0 flex-[3_1_480px]`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="month" className={ui.cardTitle}>
              {t.month(formatBillingMonth(month))}
            </h2>
            <ExportLink href={`/api/exports/tuition?month=${month}`} />
          </div>
          {rows.length === 0 ? (
            <EmptyState compact text={t.empty} />
          ) : (
            <>
              {[...byClass.values()].map((list) => (
                <div key={list[0]!.classId} className="flex flex-col gap-1">
                  <h3 className="flex items-center gap-2 font-bold">
                    <span
                      aria-hidden="true"
                      className={`size-3 rounded ${classToneBg[classTone(list[0]!.classCode)]}`}
                    />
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
                            {r.payment && isJustRecorded(r.payment.recordedAt, now) ? (
                              <span
                                lang="ja"
                                aria-hidden="true"
                                className="anim-stamp inline-grid size-9 place-items-center rounded-lg border-2 border-accent-torii font-jp text-lg leading-none font-bold text-accent-torii"
                              >
                                {vi.ja.paidStamp}
                              </span>
                            ) : null}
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
                              hasBank={settings.bank !== null}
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

        <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-4">
          <section aria-labelledby="owed" className={`${ui.card} ${ui.cardBody}`}>
            <h2 id="owed" className={ui.cardTitle}>
              {t.outstanding.heading(owed.length)}
            </h2>
            {owed.length === 0 ? (
              <EmptyState compact mood="happy" text={t.outstanding.empty} />
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{t.outstanding.intro}</p>
                <ul className="flex flex-col gap-2">
                  {owed.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={link(monthOfDate(r.billingMonth))}
                        className={`${ui.row} flex-wrap text-foreground no-underline`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{r.studentName}</span>
                          <span className="block text-[13px] text-muted-foreground">
                            {r.classCode} ·{' '}
                            {t.month(formatBillingMonth(monthOfDate(r.billingMonth)))} ·{' '}
                            {formatVnd(r.amountDue)}
                          </span>
                        </span>
                        <TuitionStatusBadge status={r.status} />
                        <span className="sr-only">{t.outstanding.open}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {canGenerate ? (
            <DialogButton
              className={`${ui.card} ${ui.summary} w-full text-left`}

              title={t.add.heading}

              label={
                <>
                  {t.add.heading}

                  <Icon name="chevronRight" size={18} />
                </>
              }
            >
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">{t.add.intro}</p>
                <AddTuitionForm key={month} month={month} options={options} />
              </div>
            </DialogButton>
          ) : null}

          <DialogButton
            className={`${ui.card} ${ui.summary} w-full text-left`}

            title={t.settings.heading}

            label={
              <>
                {t.settings.heading}

                <Icon name="chevronRight" size={18} />
              </>
            }
          >
            <div className="flex flex-col gap-3">
              <p>{t.settings.current(settings.dueDay)}</p>
              <p className="text-sm text-muted-foreground">{t.settings.hint}</p>
              <DueDayForm day={settings.dueDay} />
            </div>
          </DialogButton>

          <DialogButton
            className={`${ui.card} ${ui.summary} w-full text-left`}

            title={t.bank.heading}

            label={
              <>
                {t.bank.heading}

                <Icon name="chevronRight" size={18} />
              </>
            }
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">{t.bank.intro}</p>
              <p>
                {settings.bank
                  ? t.bank.current(
                      bankName(settings.bank.bin) ?? settings.bank.bin,
                      settings.bank.account,
                      settings.bank.holder,
                    )
                  : t.bank.none}
              </p>
              <BankAccountForm bank={settings.bank} />
            </div>
          </DialogButton>
        </div>
      </div>
    </>
  );
}
