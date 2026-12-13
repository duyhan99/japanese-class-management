'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, useTransition } from 'react';

import { Badge, type BadgeTone } from '@/components/shared/badge';
import { Icon } from '@/components/shared/icon';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { importStudents, previewStudentImport, type ImportResult } from '../import-actions';
import {
  IMPORT_FIELDS,
  IMPORT_MAX_BYTES,
  columnCount,
  detectMapping,
  looksLikeHeader,
  parseCsv,
  type ColumnChoice,
  type ImportStatus,
} from '../import';

const t = vi.students.import;

const TONE: Record<ImportStatus, { tone: BadgeTone; mark: string }> = {
  ok: { tone: 'success', mark: '✓' },
  exists: { tone: 'neutral', mark: '–' },
  duplicate: { tone: 'neutral', mark: '–' },
  error: { tone: 'danger', mark: '!' },
};

export type ClassOption = { id: string; code: string; name: string; seatsLeft: number | null };

type Step = 0 | 1 | 2 | 3;

function Stepper({ step }: { step: Step }) {
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label={t.title}>
      {t.stepNames.map((name, i) => {
        const state = i < step ? 'done' : i === step ? 'current' : 'todo';
        return (
          <li
            key={name}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex min-w-0 flex-1 items-center gap-2 last:flex-none"
          >
            <span
              className={`grid size-7 flex-none place-items-center rounded-full text-[13px] font-bold ${
                state === 'todo'
                  ? 'border border-border bg-card text-muted-foreground'
                  : 'bg-primary text-primary-foreground'
              }`}
            >
              {state === 'done' ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span
              className={`hidden truncate sm:inline ${state === 'current' ? 'font-semibold' : 'text-muted-foreground'}`}
            >
              {name}
            </span>
            {i < t.stepNames.length - 1 ? (
              <span aria-hidden="true" className="h-px min-w-3 flex-1 bg-border" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Four steps like a spreadsheet import: 1 file (or pasted cells) and where the
 * students go, 2 what each column holds, 3 review the rows, 4 done. Nothing is
 * saved before the last button; the server re-checks everything.
 */
export function StudentImportForm({ classes }: { classes: ClassOption[] }) {
  const [step, setStep] = useState<Step>(0);
  const [classId, setClassId] = useState('');
  const [text, setText] = useState('');
  const [paste, setPaste] = useState('');
  const [fileName, setFileName] = useState('');
  const [mapping, setMapping] = useState<ColumnChoice[]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const table = useMemo(() => (text ? parseCsv(text) : []), [text]);
  const cols = columnCount(table);
  const hasName = mapping.includes('fullName');
  const body = hasHeader ? table.slice(1) : table;

  const payload = () => ({
    text,
    mapping,
    hasHeader,
    classId: classId || null,
  });

  /** Take the text (file or paste), guess the columns, go to step 2. */
  function load(source: string, name: string) {
    const rows = parseCsv(source);
    if (source.trim() === '' || rows.length === 0) {
      setError(vi.students.import.problems.empty);
      return;
    }
    const header = looksLikeHeader(rows[0]);
    const n = columnCount(rows);
    const guess = header
      ? detectMapping(rows[0] ?? [])
      : (Array.from({ length: n }, (_, i) => (i === 0 ? 'fullName' : 'skip')) as ColumnChoice[]);
    setError(null);
    setText(source);
    setFileName(name);
    setHasHeader(header);
    setMapping(Array.from({ length: n }, (_, i) => guess[i] ?? 'skip'));
    setStep(1);
  }

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!/\.(csv|tsv|txt)$/i.test(file.name) && file.type !== 'text/csv') {
      setError(t.problems.notCsv);
      return;
    }
    if (file.size > IMPORT_MAX_BYTES) {
      setError(t.problems.tooLarge);
      return;
    }
    load(await file.text(), file.name);
  }

  function review() {
    setError(null);
    start(async () => {
      const r = await previewStudentImport(payload());
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setResult(r);
      setStep(2);
    });
  }

  function runImport() {
    setError(null);
    start(async () => {
      const r = await importStudents(payload());
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setResult(r);
      setStep(3);
    });
  }

  function reset() {
    setStep(0);
    setText('');
    setPaste('');
    setFileName('');
    setMapping([]);
    setResult(null);
    setError(null);
  }

  const counts = result?.counts;
  const target = result?.target;
  const seatsShort =
    !!target && target.seatsLeft !== null && !!counts && counts.ok > target.seatsLeft;

  return (
    <div className="flex flex-col gap-5">
      <Stepper step={step} />

      {error ? (
        <p
          role="alert"
          className="rounded-row bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : null}

      {step === 0 ? (
        <>
          <div className="flex flex-col gap-2 rounded-row border border-border p-4">
            <label htmlFor="import-class" className={ui.label}>
              {t.destination}
            </label>
            <select
              id="import-class"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className={ui.input}
            >
              <option value="">{t.destinationNone}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {t.destinationClass(
                    c.code,
                    c.name,
                    c.seatsLeft === null ? '' : t.seatsLeft(c.seatsLeft),
                  )}
                </option>
              ))}
            </select>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void onFile(e.dataTransfer.files[0]);
            }}
            className={`relative flex flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging ? 'border-primary bg-brand-soft' : 'border-border bg-background'
            } has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}
          >
            <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-primary">
              <Icon name="upload" size={24} />
            </span>
            <p className="text-base font-semibold">{dragging ? t.dropActive : t.dropTitle}</p>
            <p className="text-sm text-muted-foreground">{t.dropHint}</p>
            <p className="text-xs text-muted-foreground">{t.dropFormats}</p>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              aria-label={t.dropTitle}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{t.onlyName}</span>
            <a href="/api/exports/student-template" download className={ui.btnSecondary}>
              <Icon name="download" size={18} />
              {t.template}
            </a>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold tracking-wide text-muted-foreground">
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            {t.or}
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="import-paste" className={ui.label}>
              {t.pasteLabel}
            </label>
            <textarea
              id="import-paste"
              rows={4}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={t.pastePlaceholder}
              className={`${ui.input} font-mono text-[13px]`}
            />
            <p className="text-[13px] text-muted-foreground">{t.pasteHint}</p>
            <button
              type="button"
              disabled={paste.trim() === ''}
              className={`${ui.btnPrimary} self-start`}
              onClick={() => load(paste, '')}
            >
              {t.read}
            </button>
          </div>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <div>
            <h2 className={ui.cardTitle}>{t.mapTitle}</h2>
            <p className="text-sm text-muted-foreground">
              {t.mapHint} {fileName ? t.picked(fileName) : null}
            </p>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(e) => setHasHeader(e.target.checked)}
              className="size-5 accent-[var(--primary)]"
            />
            {t.hasHeader}
          </label>
          <div className="overflow-x-auto rounded-row border border-border">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-brand-soft text-[13px] text-brand-ink">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    {t.columnHeader}
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    {t.samples}
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    {t.mapColumn}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: cols }, (_, i) => (
                  <tr key={i} className="border-t border-border align-top">
                    <td className="px-3 py-2 font-medium">
                      {hasHeader && table[0]?.[i] ? table[0][i] : t.column(i + 1)}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {body
                        .slice(0, 2)
                        .map((r) => r[i])
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`${t.column(i + 1)}: ${t.mapTitle}`}
                        value={mapping[i] ?? 'skip'}
                        onChange={(e) =>
                          setMapping((m) =>
                            m.map((c, j) => {
                              const v = e.target.value as ColumnChoice;
                              if (j === i) return v;
                              // A field lives in one column: moving it frees the old one.
                              return v !== 'skip' && c === v ? 'skip' : c;
                            }),
                          )
                        }
                        className={ui.input}
                      >
                        {[...IMPORT_FIELDS, 'skip' as const].map((f) => (
                          <option key={f} value={f}>
                            {t.fields[f]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!hasName ? <p className="text-sm text-danger">{t.mapNeedName}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={ui.btnSecondary} onClick={() => setStep(0)}>
              {t.back}
            </button>
            <button
              type="button"
              disabled={!hasName || pending}
              className={ui.btnPrimary}
              onClick={review}
            >
              {pending ? t.previewing : t.next}
            </button>
          </div>
        </>
      ) : null}

      {step >= 2 && result?.rows && counts ? (
        <>
          <p role="status" className="text-sm font-semibold">
            {step === 3
              ? result.message
              : t.summary(counts.ok, counts.exists, counts.duplicate, counts.error)}
          </p>
          {step === 2 && target ? (
            <p className="text-sm text-muted-foreground">
              {t.intoClass(
                target.name,
                target.seatsLeft === null ? '' : t.seatsLeft(target.seatsLeft),
              )}
            </p>
          ) : null}
          {seatsShort && target?.seatsLeft !== null && target ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {vi.students.import.problems.notEnoughSeats(
                target.name,
                target.seatsLeft ?? 0,
                counts.ok,
              )}
            </p>
          ) : null}
          <div className="overflow-x-auto rounded-row border border-border">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-brand-soft text-[13px] text-brand-ink">
                <tr>
                  {[t.table.line, t.table.name, t.table.email, t.table.phone, t.table.status].map(
                    (h) => (
                      <th key={h} scope="col" className="px-3 py-2 font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.line} className="border-t border-border align-top">
                    <td className="px-3 py-2 text-muted-foreground tabular-nums">{r.line}</td>
                    <td className="px-3 py-2 font-medium">{r.fullName || '—'}</td>
                    <td className="px-3 py-2 break-all">{r.email ?? '—'}</td>
                    <td className="px-3 py-2">{r.phone ?? '—'}</td>
                    <td className="px-3 py-2">
                      <Badge {...TONE[r.status]} label={t.status[r.status]} />
                      {r.reason ? <p className="mt-1 text-[13px] text-danger">{r.reason}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {step === 3 ? (
            <div className="flex flex-wrap gap-3">
              <Link href="/t/students" className={ui.btnPrimary}>
                {t.viewList}
              </Link>
              <button type="button" className={ui.btnSecondary} onClick={reset}>
                {t.importMore}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={ui.btnSecondary} onClick={() => setStep(1)}>
                {t.back}
              </button>
              {counts.ok > 0 ? (
                <button
                  type="button"
                  disabled={pending || seatsShort}
                  className={ui.btnPrimary}
                  onClick={runImport}
                >
                  {pending ? t.importing : t.doImport(counts.ok)}
                </button>
              ) : (
                <p className="text-sm text-muted-foreground">{t.none}</p>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
