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
      <defs>
        <linearGradient id="banner-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8CCBEA" />
          <stop offset="1" stopColor="#DCF0F7" />
        </linearGradient>
      </defs>
      <rect width="1080" height="230" fill="url(#banner-sky)" />
      {/* Sun with a soft halo */}
      <circle cx="690" cy="66" r="54" fill="#FFF3C9" opacity="0.55" />
      <circle cx="690" cy="66" r="32" fill="#FBE7A8" />
      {/* Clouds */}
      <g fill="#ffffff" opacity="0.95">
        <circle cx="560" cy="56" r="16" />
        <circle cx="584" cy="44" r="24" />
        <circle cx="612" cy="58" r="15" />
        <rect x="544" y="56" width="82" height="17" rx="8.5" />
      </g>
      <g fill="#ffffff" opacity="0.8">
        <circle cx="940" cy="30" r="12" />
        <circle cx="958" cy="22" r="17" />
        <circle cx="980" cy="32" r="11" />
        <rect x="928" y="30" width="64" height="13" rx="6.5" />
      </g>
      {/* Mt. Fuji: two tones, snow cap with a jagged edge (shifted right so the peak stays
          visible when the card crops the left of the scene) */}
      <g transform="translate(80 0)">
        <path d="M590 198 C660 152 730 72 770 34 C810 72 880 152 950 198 Z" fill="#7A97C2" />
        <path
          d="M770 34 C810 72 880 152 950 198 L806 198 C806 150 788 92 770 34 Z"
          fill="#6A86B6"
        />
        <path
          d="M741 68 C752 55 762 44 770 34 C778 44 788 55 800 70 L790 66 L782 80 L772 66 L762 82 L754 68 L747 76 Z"
          fill="#ffffff"
        />
        <path d="M770 34 C778 44 788 55 800 70 L790 66 L782 80 L772 66 Z" fill="#DCE9F5" />
      </g>
      {/* Hills */}
      <path d="M520 198 Q690 158 860 182 T1080 170 V230 H520Z" fill="#B5DDD0" />
      <path d="M430 204 Q620 168 820 188 T1080 180 V230 H430Z" fill="#8FC594" />
      <path d="M0 208 Q400 184 700 202 T1080 198 V230 H0Z" fill="#5E9C4B" />
      {/* Small sakura tree in front of the mountain */}
      <g transform="translate(70 0)">
        <rect x="697" y="170" width="6" height="32" rx="3" fill="#6B4A36" />
        <g fill="#F7BFCD">
          <circle cx="700" cy="160" r="19" />
          <circle cx="683" cy="171" r="14" />
          <circle cx="718" cy="169" r="14" />
        </g>
        <circle cx="704" cy="153" r="10" fill="#FBD6DF" />
      </g>
      {/* Pine: leaning trunk and layered canopy */}
      <path
        d="M978 210 C968 176 988 150 980 112"
        fill="none"
        stroke="#6B4A36"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M981 140 C1002 136 1014 126 1022 112"
        fill="none"
        stroke="#6B4A36"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="#3F7F3A">
        <ellipse cx="985" cy="86" rx="42" ry="16" />
        <ellipse cx="946" cy="116" rx="38" ry="14" />
        <ellipse cx="1024" cy="110" rx="32" ry="13" />
      </g>
      <g fill="#5FA04F">
        <ellipse cx="988" cy="80" rx="30" ry="9" />
        <ellipse cx="948" cy="110" rx="26" ry="7" />
        <ellipse cx="1026" cy="104" rx="22" ry="6" />
      </g>
      {/* Blossoms on the grass */}
      <g fill="#F7BFCD">
        <circle cx="610" cy="214" r="3" />
        <circle cx="648" cy="220" r="2.5" />
        <circle cx="778" cy="218" r="3" />
        <circle cx="860" cy="212" r="2.5" />
        <circle cx="905" cy="220" r="3" />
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
