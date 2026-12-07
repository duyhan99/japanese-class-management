/**
 * Mochi, the app's own mascot (design.md 3.2): a rice cake with a leaf, white
 * sticker outline. Decorative only (aria-hidden). At most one per screen.
 * Size comes from `className` (e.g. "w-24"); the height follows the 120×104 box.
 * CSP: attributes and classes only, no inline style.
 */
export function Mochi({
  mood = 'happy',
  className = 'w-[120px]',
  bob = false,
  paws = false,
  wave = false,
}: {
  /** relax: content closed eyes and a floating note (nothing left to do). */
  mood?: 'happy' | 'sleep' | 'relax';
  className?: string;
  /** Gentle float (off with prefers-reduced-motion). */
  bob?: boolean;
  /**
   * Two paws that cover the eyes while a password is typed (CSS only: shown
   * inside a `.mochi-watch` container whose `[data-secret]` input has focus).
   */
  paws?: boolean;
  /** A paw that waves hello on arrival and again every few seconds (happy mood). */
  wave?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 104"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto overflow-visible drop-shadow-mochi ${bob ? 'anim-bob' : ''} ${className}`}
    >
      <g fill="#ffffff" stroke="#ffffff" strokeWidth="10" strokeLinejoin="round">
        <ellipse cx="60" cy="66" rx="50" ry="34" />
        <path d="M58 30c-6-14 6-24 20-22-2 12-8 20-20 22z" />
      </g>
      <path
        d="M58 30c-6-14 6-24 20-22-2 12-8 20-20 22z"
        fill="#7DBF6A"
        stroke="#2F3A36"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <ellipse cx="60" cy="66" rx="50" ry="34" fill="#FFFBF2" stroke="#2F3A36" strokeWidth="2.5" />
      {mood === 'sleep' ? (
        <>
          <path
            d="M38 63q6 5 12 0M70 63q6 5 12 0"
            fill="none"
            stroke="#2F3A36"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <ellipse cx="60" cy="75" rx="3" ry="2.4" fill="#2F3A36" />
          <g className="anim-drift" fill="#4E5A63" fontSize="13" fontWeight="700">
            <text x="96" y="30">
              z
            </text>
            <text x="106" y="18" fontSize="10">
              z
            </text>
          </g>
        </>
      ) : mood === 'relax' ? (
        <>
          <path
            d="M38 64q6-6 12 0M70 64q6-6 12 0"
            fill="none"
            stroke="#2F3A36"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M53 71q7 7 14 0"
            fill="none"
            stroke="#2F3A36"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <g className="anim-drift" fill="#4E5A63" fontSize="16" fontWeight="700">
            <text x="98" y="28">
              ♪
            </text>
          </g>
        </>
      ) : (
        <>
          <ellipse cx="44" cy="62" rx="3.2" ry="4.2" fill="#2F3A36" />
          <ellipse cx="76" cy="62" rx="3.2" ry="4.2" fill="#2F3A36" />
          <path
            d="M54 70q3 4 6 0q3 4 6 0"
            fill="none"
            stroke="#2F3A36"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      )}
      <ellipse cx="34" cy="72" rx="7" ry="4" fill="#F3A6B5" />
      <ellipse cx="86" cy="72" rx="7" ry="4" fill="#F3A6B5" />
      {wave && mood === 'happy' ? (
        <g className="anim-wave" strokeLinecap="round">
          <ellipse
            cx="106"
            cy="40"
            rx="9.5"
            ry="8.5"
            fill="#ffffff"
            stroke="#ffffff"
            strokeWidth="9"
          />
          <ellipse
            cx="106"
            cy="40"
            rx="9.5"
            ry="8.5"
            fill="#FFFBF2"
            stroke="#2F3A36"
            strokeWidth="2.5"
          />
          <path
            d="M102 31.5l1 3.2M107 30l.2 3.4M112 31.5l-1 3.2"
            fill="none"
            stroke="#2F3A36"
            strokeWidth="2"
          />
        </g>
      ) : null}
      {paws ? (
        <g fill="#FFFBF2" stroke="#2F3A36" strokeWidth="2.5" strokeLinecap="round">
          <g className="mochi-paw">
            <ellipse cx="43" cy="64" rx="14" ry="11" transform="rotate(-18 43 64)" />
            <path d="M36 56.5l1.5 4M42 54.5l.5 4.2M48 55l-.6 4" fill="none" strokeWidth="2" />
          </g>
          <g className="mochi-paw mochi-paw-r">
            <ellipse cx="77" cy="64" rx="14" ry="11" transform="rotate(18 77 64)" />
            <path d="M84 56.5l-1.5 4M78 54.5l-.5 4.2M72 55l.6 4" fill="none" strokeWidth="2" />
          </g>
        </g>
      ) : null}
    </svg>
  );
}
