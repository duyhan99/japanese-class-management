'use client';

import { useState } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

/** Shows a freshly generated temporary password once (OD-14). Never persisted client-side. */
export function TempPasswordNotice({ message, password }: { message: string; password: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-control border border-brand bg-brand-soft p-4"
    >
      <p className="font-semibold text-success">{message}</p>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">{vi.accounts.tempPassword.label}</span>
        <code className="rounded-lg bg-card px-3 py-2 font-mono text-lg tracking-wider select-all">
          {password}
        </code>
        <button type="button" onClick={copy} className={ui.btnSecondary}>
          {copied ? vi.common.copied : vi.common.copy}
        </button>
      </div>
      <p className="text-sm text-muted-foreground">{vi.accounts.tempPassword.note}</p>
    </div>
  );
}
