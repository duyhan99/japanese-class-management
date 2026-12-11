'use client';

import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';

import { Badge, type BadgeTone } from '@/components/shared/badge';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

import { importStudents, previewStudentImport, type ImportResult } from '../import-actions';
import { IMPORT_MAX_BYTES, type ImportStatus } from '../import';

const t = vi.students.import;

const TONE: Record<ImportStatus, { tone: BadgeTone; mark: string }> = {
  ok: { tone: 'success', mark: '✓' },
  exists: { tone: 'neutral', mark: '–' },
  duplicate: { tone: 'neutral', mark: '–' },
  error: { tone: 'danger', mark: '!' },
};

/** Pick a CSV, preview what would happen, then import (the server re-checks everything). */
export function StudentImportForm() {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  async function onPick(file: File | undefined) {
    setResult(null);
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setCsv('');
      setFileName('');
      setResult({ ok: false, message: t.problems.notCsv });
      return;
    }
    if (file.size > IMPORT_MAX_BYTES) {
      setCsv('');
      setFileName('');
      setResult({ ok: false, message: t.problems.tooLarge });
      return;
    }
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    start(async () => setResult(await previewStudentImport(text)));
  }

  const done = result?.added !== undefined;
  const counts = result?.counts;

  return (
    <div className="flex flex-col gap-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        {t.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <a href="/api/exports/student-template" download className={ui.btnSecondary}>
          {t.template}
        </a>
        <label
          className={`${ui.btnPrimary} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}
        >
          {pending && !result ? t.previewing : t.pick}
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={pending}
            onChange={(e) => void onPick(e.target.files?.[0])}
          />
        </label>
        {fileName ? (
          <span className="text-sm text-muted-foreground">{t.picked(fileName)}</span>
        ) : null}
      </div>

      {result && !result.ok ? (
        <p
          role="alert"
          className="rounded-row bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
        >
          {result.message}
        </p>
      ) : null}

      {result?.ok && result.rows && counts ? (
        <>
          <p role="status" className="text-sm font-semibold">
            {done
              ? result.message
              : t.summary(counts.ok, counts.exists, counts.duplicate, counts.error)}
          </p>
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
          {done ? (
            <Link href="/t/students" className={`${ui.btnPrimary} self-start`}>
              {t.viewList}
            </Link>
          ) : counts.ok > 0 ? (
            <button
              type="button"
              disabled={pending}
              className={`${ui.btnPrimary} self-start`}
              onClick={() => start(async () => setResult(await importStudents(csv)))}
            >
              {pending ? t.importing : t.doImport(counts.ok)}
            </button>
          ) : (
            <p className="text-sm text-muted-foreground">{t.none}</p>
          )}
        </>
      ) : null}
    </div>
  );
}
