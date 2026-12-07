import { Mochi } from './mochi';

/**
 * Empty state (design.md 6): Mochi + one sentence + the next step.
 * `compact` puts Mochi beside the text, for use inside a card.
 */
export function EmptyState({
  text,
  mood = 'sleep',
  compact = false,
  children,
}: {
  text: React.ReactNode;
  mood?: 'happy' | 'sleep' | 'relax';
  compact?: boolean;
  /** Optional next-step link or button. */
  children?: React.ReactNode;
}) {
  if (compact) {
    return (
      <div className="flex items-center gap-3.5 py-1">
        <Mochi mood={mood} className="w-14" />
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">{text}</p>
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <Mochi mood={mood} className="w-24" />
      <p className="max-w-sm text-[15px] text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}
