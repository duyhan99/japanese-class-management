/**
 * Flat Japanese landscapes (design.md 3.2, 4.4): sky in Aqua Splash, sun,
 * clouds, Fuji, hills, a torii. Decorative only; fill their positioned parent.
 * Used sparingly: login, the dashboard greeting, the class header and the
 * student's next-lesson card.
 */

import type { Season } from '@/lib/season';

const fill = 'pointer-events-none absolute inset-0 size-full';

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
      <rect width="1440" height="900" fill="#E4E8FC" />
      <rect width="1440" height="300" fill="#B9C4F8" />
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

type Palette = {
  skyTop: string;
  skyBottom: string;
  sun: string;
  halo: string;
  fuji: string;
  fujiShade: string;
  snow: string;
  snowShade: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  trunk: string;
  cloud: string;
};

/** One palette per Vietnamese season (lib/season), pastel like the glass reference. */
const PALETTES: Record<Season, Palette> = {
  spring: {
    skyTop: '#A9C8F2',
    skyBottom: '#F8E1EC',
    sun: '#FFF1C9',
    halo: '#FFF8E4',
    fuji: '#8FA6D8',
    fujiShade: '#7E93C8',
    snow: '#FFFFFF',
    snowShade: '#E6EAF8',
    hillFar: '#D4EAD9',
    hillMid: '#A9D6AA',
    hillNear: '#7DB872',
    trunk: '#6B4A36',
    cloud: '#FFFFFF',
  },
  summer: {
    skyTop: '#5FB3F0',
    skyBottom: '#CDEBFA',
    sun: '#FFE9A6',
    halo: '#FFF4CC',
    fuji: '#6E8FC4',
    fujiShade: '#5B7BB2',
    snow: '#FFFFFF',
    snowShade: '#DCE6F4',
    hillFar: '#9FD6B2',
    hillMid: '#6DBE62',
    hillNear: '#3FA04A',
    trunk: '#6B4A36',
    cloud: '#FFFFFF',
  },
  autumn: {
    skyTop: '#F3BE8C',
    skyBottom: '#FDEFD9',
    sun: '#FFE2A8',
    halo: '#FFF0CC',
    fuji: '#8F8AC0',
    fujiShade: '#7D78AE',
    snow: '#FFFFFF',
    snowShade: '#ECE6F3',
    hillFar: '#F0CF8E',
    hillMid: '#E0A04A',
    hillNear: '#BD6B2C',
    trunk: '#6B4A36',
    cloud: '#FFF6EA',
  },
  winter: {
    skyTop: '#9DB8E0',
    skyBottom: '#E8F0FA',
    sun: '#F6F2E2',
    halo: '#FFFFFF',
    fuji: '#7F96C8',
    fujiShade: '#6D85B8',
    snow: '#FFFFFF',
    snowShade: '#DCE7F5',
    hillFar: '#F1F6FB',
    hillMid: '#DCE6F2',
    hillNear: '#C5D3E6',
    trunk: '#6B4A36',
    cloud: '#FFFFFF',
  },
};

/** Fireworks of the summer banner: [x, y, size, colour]. */
const BURSTS = [
  [760, 40, 28, '#FF8FAE'],
  [960, 50, 32, '#9C8CFF'],
  [1045, 118, 22, '#5CCDB8'],
  [640, 120, 20, '#FFC84A'],
] as const;

/** A firework burst: 8 short rays and a core, absolute coordinates (no transform). */
function Burst({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  const rays = Array.from({ length: 8 }, (_, k) => {
    const a = (k * Math.PI) / 4;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return (
      <line
        key={k}
        x1={x + c * r * 0.45}
        y1={y + sn * r * 0.45}
        x2={x + c * r}
        y2={y + sn * r}
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    );
  });
  return (
    <g className="spark">
      {rays}
      <circle cx={x} cy={y} r="3.5" fill={color} />
    </g>
  );
}

/** Pine with a leaning trunk and a layered canopy; snow on top in winter. */
function Pine({ snowy, trunk }: { snowy: boolean; trunk: string }) {
  return (
    <>
      <path
        d="M978 210 C968 176 988 150 980 112"
        fill="none"
        stroke={trunk}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M981 140 C1002 136 1014 126 1022 112"
        fill="none"
        stroke={trunk}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="#3F7F3A">
        <ellipse cx="985" cy="86" rx="42" ry="16" />
        <ellipse cx="946" cy="116" rx="38" ry="14" />
        <ellipse cx="1024" cy="110" rx="32" ry="13" />
      </g>
      <g fill={snowy ? '#FFFFFF' : '#5FA04F'}>
        <ellipse cx="988" cy={snowy ? 76 : 80} rx="30" ry={snowy ? 8 : 9} />
        <ellipse cx="948" cy={snowy ? 107 : 110} rx="26" ry="7" />
        <ellipse cx="1026" cy={snowy ? 101 : 104} rx="22" ry="6" />
      </g>
    </>
  );
}

/** Broad-leaved tree: pink sakura in spring, red momiji in autumn. */
function BloomTree({ leaf, light, trunk }: { leaf: string; light: string; trunk: string }) {
  return (
    <>
      <path
        d="M984 210 C978 178 992 152 984 120 M984 150 C1004 142 1016 130 1024 116 M984 160 C966 150 956 140 950 126"
        fill="none"
        stroke={trunk}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <g fill={leaf}>
        <circle cx="985" cy="92" r="34" />
        <circle cx="948" cy="112" r="26" />
        <circle cx="1024" cy="106" r="26" />
        <circle cx="1000" cy="128" r="20" />
      </g>
      <g fill={light}>
        <circle cx="992" cy="80" r="16" />
        <circle cx="940" cy="104" r="11" />
        <circle cx="1030" cy="98" r="11" />
      </g>
    </>
  );
}

/** Start points of the falling petals / leaves / snowflakes (viewBox units). */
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

function Faller({ season, x, y }: { season: Season; x: number; y: number }) {
  if (season === 'spring')
    return (
      <ellipse
        className="fall"
        cx={x}
        cy={y}
        rx="6"
        ry="3.6"
        fill="#F7BFCD"
        stroke="#E894A9"
        strokeWidth="0.8"
      />
    );
  if (season === 'autumn')
    return (
      <path
        className="fall"
        d={`M${x} ${y} c4 -7 11 -7 14 0 c-3 7 -10 7 -14 0z`}
        fill={x % 40 < 20 ? '#D2452F' : '#E8832F'}
      />
    );
  return <circle className="fall" cx={x} cy={y} r="4" fill="#ffffff" />;
}

/**
 * Wide banner scene, anchored bottom-right so the left side stays calm for
 * text. Its look follows the Vietnamese season: spring sakura, summer sky with
 * fireworks, autumn red maple, winter snow.
 */
export function BannerScene({ season = 'spring' }: { season?: Season }) {
  const c = PALETTES[season];
  return (
    <svg
      viewBox="0 0 1080 230"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      focusable="false"
      className={fill}
    >
      <defs>
        <linearGradient id={`banner-sky-${season}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.skyTop} />
          <stop offset="1" stopColor={c.skyBottom} />
        </linearGradient>
      </defs>
      <rect width="1080" height="230" fill={`url(#banner-sky-${season})`} />
      {/* Sun with a soft halo */}
      <circle cx="690" cy="66" r="54" fill={c.halo} opacity="0.6" />
      <circle cx="690" cy="66" r="32" fill={c.sun} />
      {/* Clouds */}
      <g fill={c.cloud} opacity="0.95">
        <circle cx="560" cy="56" r="16" />
        <circle cx="584" cy="44" r="24" />
        <circle cx="612" cy="58" r="15" />
        <rect x="544" y="56" width="82" height="17" rx="8.5" />
      </g>
      <g fill={c.cloud} opacity="0.8">
        <circle cx="940" cy="30" r="12" />
        <circle cx="958" cy="22" r="17" />
        <circle cx="980" cy="32" r="11" />
        <rect x="928" y="30" width="64" height="13" rx="6.5" />
      </g>
      {season === 'summer' ? (
        <g className="sparks">
          {BURSTS.map(([x, y, r, color]) => (
            <Burst key={x} x={x} y={y} r={r} color={color} />
          ))}
        </g>
      ) : null}
      {/* Mt. Fuji: two tones, snow cap with a jagged edge (shifted right so the peak stays
          visible when the card crops the left of the scene) */}
      <g transform="translate(80 0)">
        <path d="M590 198 C660 152 730 72 770 34 C810 72 880 152 950 198 Z" fill={c.fuji} />
        <path
          d="M770 34 C810 72 880 152 950 198 L806 198 C806 150 788 92 770 34 Z"
          fill={c.fujiShade}
        />
        <path
          d="M741 68 C752 55 762 44 770 34 C778 44 788 55 800 70 L790 66 L782 80 L772 66 L762 82 L754 68 L747 76 Z"
          fill={c.snow}
        />
        <path d="M770 34 C778 44 788 55 800 70 L790 66 L782 80 L772 66 Z" fill={c.snowShade} />
      </g>
      {/* Hills */}
      <path d="M520 198 Q690 158 860 182 T1080 170 V230 H520Z" fill={c.hillFar} />
      <path d="M430 204 Q620 168 820 188 T1080 180 V230 H430Z" fill={c.hillMid} />
      <path d="M0 208 Q400 184 700 202 T1080 198 V230 H0Z" fill={c.hillNear} />
      {/* Small sakura tree in front of the mountain (spring, summer) */}
      {season === 'spring' || season === 'summer' ? (
        <g transform="translate(70 0)">
          <rect x="697" y="170" width="6" height="32" rx="3" fill={c.trunk} />
          <g fill={season === 'spring' ? '#F7BFCD' : '#7CC47A'}>
            <circle cx="700" cy="160" r="19" />
            <circle cx="683" cy="171" r="14" />
            <circle cx="718" cy="169" r="14" />
          </g>
          <circle cx="704" cy="153" r="10" fill={season === 'spring' ? '#FBD6DF' : '#A3DBA0'} />
        </g>
      ) : null}
      {/* The big tree on the right */}
      {season === 'spring' ? (
        <BloomTree leaf="#F4A9C0" light="#FBD3DF" trunk={c.trunk} />
      ) : season === 'autumn' ? (
        <BloomTree leaf="#D2452F" light="#EE7B3C" trunk={c.trunk} />
      ) : (
        <Pine snowy={season === 'winter'} trunk={c.trunk} />
      )}
      {/* Blossoms / fallen leaves on the grass */}
      <g
        fill={
          season === 'spring'
            ? '#F7BFCD'
            : season === 'autumn'
              ? '#D2452F'
              : season === 'summer'
                ? '#FFD66B'
                : '#FFFFFF'
        }
      >
        <circle cx="610" cy="214" r="3" />
        <circle cx="648" cy="220" r="2.5" />
        <circle cx="778" cy="218" r="3" />
        <circle cx="860" cy="212" r="2.5" />
        <circle cx="905" cy="220" r="3" />
      </g>
      {season !== 'summer' ? (
        // Seasonal decoration: petals, maple leaves or snow drifting down
        // (globals.css .fall; static with prefers-reduced-motion).
        <g className="fallers">
          {FALLERS.map(([x, y]) => (
            <Faller key={x} season={season} x={x} y={y} />
          ))}
        </g>
      ) : null}
    </svg>
  );
}
