/**
 * Flat Japanese landscapes (design.md 3.2, 4.4): sky in Aqua Splash, sun,
 * clouds, Fuji, hills, a torii. Decorative only; fill their positioned parent.
 * Used sparingly: login, the dashboard greeting, the class header and the
 * student's next-lesson card.
 */

import type { Season } from '@/lib/season';

const fill = 'pointer-events-none absolute inset-0 size-full';

/** Start points of the falling petals / snowflakes (viewBox units, right half). */
const FALLERS = [
  [520, -10],
  [610, -40],
  [700, 0],
  [780, -60],
  [860, -20],
  [940, -50],
  [1010, -5],
  [1060, -35],
] as const;

/** Full-screen scene behind the sign-in and change-password forms. */
export function LandscapeScene() {
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={fill}
    >
      <rect width="1440" height="900" fill="#C6E8EE" />
      <rect width="1440" height="300" fill="#8CCBEA" />
      <circle cx="1210" cy="150" r="64" fill="#FBE7A8" />
      <g fill="#ffffff">
        <circle cx="180" cy="160" r="34" />
        <circle cx="225" cy="140" r="46" />
        <circle cx="280" cy="165" r="32" />
        <rect x="150" y="160" width="160" height="36" rx="18" />
      </g>
      <g fill="#ffffff">
        <circle cx="960" cy="230" r="28" />
        <circle cx="1000" cy="212" r="40" />
        <circle cx="1048" cy="232" r="26" />
        <rect x="935" y="230" width="140" height="30" rx="15" />
      </g>
      <polygon points="380,640 720,250 1060,640" fill="#7A97C2" />
      <polygon
        points="636,346 720,250 804,346 776,334 752,358 724,334 698,360 668,336"
        fill="#ffffff"
      />
      <path d="M0 640 Q240 560 480 620 T960 600 T1440 610 V900 H0Z" fill="#8FC594" />
      <path d="M0 720 Q300 650 620 710 T1440 690 V900 H0Z" fill="#5E9C4B" />
      <path d="M560 900 L690 730 L770 730 L900 900Z" fill="#EADBB0" />
      <g>
        <rect x="196" y="470" width="22" height="300" fill="#D2452F" />
        <rect x="352" y="470" width="22" height="300" fill="#D2452F" />
        <rect x="168" y="500" width="234" height="16" fill="#D2452F" />
        <path d="M140 452 Q285 470 430 452 L436 436 Q285 454 134 436Z" fill="#3A2A28" />
        <rect x="150" y="456" width="270" height="16" fill="#D2452F" />
        <rect x="276" y="472" width="18" height="28" fill="#3A2A28" />
      </g>
    </svg>
  );
}

/** Wide banner scene, anchored bottom-right so the left side stays calm for text. */
export function BannerScene({ season = null }: { season?: Season }) {
  return (
    <svg
      viewBox="0 0 1080 230"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      focusable="false"
      className={fill}
    >
      <rect width="1080" height="230" fill="#8CCBEA" />
      <circle cx="980" cy="52" r="30" fill="#FBE7A8" />
      <g fill="#ffffff">
        <circle cx="690" cy="58" r="20" />
        <circle cx="718" cy="46" r="28" />
        <circle cx="750" cy="60" r="18" />
        <rect x="672" y="58" width="96" height="20" rx="10" />
      </g>
      <polygon points="560,190 720,40 880,190" fill="#7A97C2" />
      <polygon points="684,74 720,40 756,74 742,70 730,82 718,70 706,84 694,72" fill="#ffffff" />
      <path d="M440 190 Q620 150 820 175 T1080 165 V230 H440Z" fill="#8FC594" />
      <path d="M0 205 Q400 180 700 200 T1080 196 V230 H0Z" fill="#5E9C4B" />
      <rect x="948" y="120" width="16" height="86" rx="6" fill="#6B4A36" />
      <g fill="#3F7F3A">
        <circle cx="930" cy="110" r="34" />
        <circle cx="972" cy="92" r="40" />
        <circle cx="1004" cy="122" r="30" />
      </g>
      {season ? (
        // Seasonal decoration (lib/season): petals or snow drifting down
        // (globals.css .fall; static with prefers-reduced-motion).
        <g className="fallers">
          {FALLERS.map(([x, y]) =>
            season === 'sakura' ? (
              <ellipse
                key={x}
                className="fall"
                cx={x}
                cy={y}
                rx="6"
                ry="3.6"
                fill="#F7BFCD"
                stroke="#E894A9"
                strokeWidth="0.8"
              />
            ) : (
              <circle key={x} className="fall" cx={x} cy={y} r="4" fill="#ffffff" />
            ),
          )}
        </g>
      ) : null}
    </svg>
  );
}
