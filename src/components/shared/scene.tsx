/**
 * Flat Japanese landscapes (design.md 3.2, 4.4): sky in Aqua Splash, sun,
 * clouds, Fuji, hills, a torii. Decorative only; fill their positioned parent.
 * Used sparingly: login, the dashboard greeting, the class header and the
 * student's next-lesson card.
 */

import type { Season } from '@/lib/season';

const fill = 'pointer-events-none absolute inset-0 size-full';

/** Five-petal sakura flower (login branches). */
function Blossom({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
  const d = r * 0.95;
  return (
    <g>
      {[0, 72, 144, 216, 288].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <circle
            key={deg}
            cx={x + Math.sin(rad) * d}
            cy={y - Math.cos(rad) * d}
            r={r * 0.72}
            fill="#F9C9D5"
            stroke="#EBA0B4"
            strokeWidth="0.8"
          />
        );
      })}
      <circle cx={x} cy={y} r={r * 0.32} fill="#E7798F" />
    </g>
  );
}

/** Round sakura crown: layered pink circles. */
function SakuraCrown({ cx, cy, s = 1 }: { cx: number; cy: number; s?: number }) {
  const blobs: [number, number, number, string][] = [
    [0, 0, 62, '#F4B9C8'],
    [-58, 22, 46, '#F4B9C8'],
    [56, 18, 48, '#F4B9C8'],
    [-20, -40, 44, '#F8CAD5'],
    [30, -36, 40, '#F8CAD5'],
    [-6, 30, 40, '#EFA6BA'],
    [-44, -6, 26, '#FBDCE4'],
    [18, -12, 24, '#FBDCE4'],
    [50, -6, 18, '#FBDCE4'],
  ];
  return (
    <g>
      {blobs.map(([dx, dy, r, c], i) => (
        <circle key={i} cx={cx + dx * s} cy={cy + dy * s} r={r * s} fill={c} />
      ))}
    </g>
  );
}

const PETALS = [
  [120, -20],
  [230, -60],
  [340, -10],
  [430, -80],
  [520, -30],
  [610, -70],
  [680, -15],
  [60, -90],
] as const;

/**
 * Spring illustration behind the sign-in and change-password greeting
 * (12-Dec-2026 mockup): pale sky, peach sun, Fuji with snow, a torii, sakura
 * trees and branches, stepping stones and falling petals. Anchored to the
 * bottom so the top stays calm for the text.
 */
export function LoginScene() {
  return (
    <svg
      viewBox="0 0 720 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
      className={`${fill} [filter:var(--scene-filter)]`}
    >
      <defs>
        <linearGradient id="login-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D3E3F1" />
          <stop offset="0.45" stopColor="#EAF0F1" />
          <stop offset="0.72" stopColor="#F8EEDC" />
        </linearGradient>
        <linearGradient id="login-fuji" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7E96C1" />
          <stop offset="1" stopColor="#B9C8DF" />
        </linearGradient>
        <linearGradient id="login-meadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9EAB5" />
          <stop offset="1" stopColor="#A4CB80" />
        </linearGradient>
        <radialGradient id="login-halo">
          <stop offset="0.45" stopColor="#FBE0C2" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FBE0C2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="720" height="900" fill="url(#login-sky)" />

      <g fill="#ffffff" opacity="0.85">
        <ellipse cx="80" cy="300" rx="90" ry="26" />
        <ellipse cx="130" cy="284" rx="50" ry="26" />
        <ellipse cx="590" cy="350" rx="110" ry="24" />
        <ellipse cx="560" cy="334" rx="56" ry="24" />
        <ellipse cx="640" cy="200" rx="70" ry="18" />
      </g>

      <g transform="translate(0 40)">
        <circle cx="560" cy="540" r="120" fill="url(#login-halo)" />
        <circle cx="560" cy="540" r="62" fill="#F6C392" />

        <path
          d="M140 780 C290 690 390 570 448 512 Q470 492 492 512 C550 570 650 690 800 780 Z"
          fill="url(#login-fuji)"
        />
        <path
          d="M470 500 Q482 504 492 512 C550 570 650 690 800 780 L620 780 C560 690 510 600 470 500Z"
          fill="#6F87B3"
          opacity="0.35"
        />
        <path
          d="M405 570 C425 545 444 524 458 510 Q470 498 482 510 C496 524 515 545 535 570 L521 566 L508 590 L494 566 L480 600 L466 568 L452 594 L438 566 L422 584 Z"
          fill="#ffffff"
        />
        <path
          d="M470 502 Q478 504 482 510 C496 524 515 545 535 570 L521 566 L508 590 L494 566 L480 600 L476 560 Z"
          fill="#DDE6F3"
        />

        <path d="M0 760 Q140 728 300 748 T560 740 T720 738 V900 H0Z" fill="#C3DAA6" />
        <g fill="#AFCB92">
          <ellipse cx="380" cy="752" rx="70" ry="16" />
          <ellipse cx="520" cy="748" rx="60" ry="14" />
          <ellipse cx="640" cy="752" rx="70" ry="16" />
        </g>
        <path d="M0 790 Q180 760 360 780 T720 772 V900 H0Z" fill="url(#login-meadow)" />

        <g fill="#C8CBC2">
          <ellipse cx="350" cy="808" rx="34" ry="10" />
          <ellipse cx="280" cy="838" rx="42" ry="12" />
          <ellipse cx="370" cy="866" rx="40" ry="13" />
          <ellipse cx="240" cy="890" rx="52" ry="15" />
        </g>
        <g fill="#DDE0D7">
          <ellipse cx="346" cy="805" rx="24" ry="6" />
          <ellipse cx="276" cy="834" rx="30" ry="7" />
          <ellipse cx="366" cy="862" rx="28" ry="8" />
          <ellipse cx="236" cy="885" rx="38" ry="9" />
        </g>

        <g>
          <path d="M152 600 L170 600 L174 812 L148 812 Z" fill="#D2452F" />
          <path d="M282 600 L300 600 L304 812 L278 812 Z" fill="#D2452F" />
          <path d="M152 600 L158 600 L156 812 L148 812 Z" fill="#B53624" />
          <path d="M282 600 L288 600 L286 812 L278 812 Z" fill="#B53624" />
          <rect x="142" y="790" width="38" height="26" rx="3" fill="#3B3633" />
          <rect x="272" y="790" width="38" height="26" rx="3" fill="#3B3633" />
          <rect x="124" y="628" width="204" height="14" fill="#D2452F" />
          <rect x="218" y="586" width="16" height="42" fill="#3B3633" />
          <rect x="112" y="580" width="228" height="16" fill="#D2452F" />
          <path d="M86 560 Q226 578 366 560 L372 544 Q226 564 80 544Z" fill="#4B6A54" />
          <path d="M92 566 Q226 584 360 566 L362 574 Q226 592 90 574Z" fill="#33473A" />
        </g>

        <path
          d="M58 900 C62 840 70 790 66 720 M66 760 C86 740 100 720 104 690 M64 740 C46 722 36 700 34 676"
          fill="none"
          stroke="#7A5A48"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <SakuraCrown cx={60} cy={660} />
        <path
          d="M690 900 C688 850 682 810 690 760 M688 800 C670 784 660 766 656 744"
          fill="none"
          stroke="#7A5A48"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <SakuraCrown cx={690} cy={720} s={0.8} />

        <g fill="#7FAF5E">
          <path d="M10 900 q6 -28 12 0 q6 -34 12 0 q6 -24 12 0Z" />
          <path d="M640 900 q6 -30 12 0 q6 -36 12 0 q6 -26 12 0Z" />
          <path d="M480 900 q5 -20 10 0 q5 -26 10 0Z" />
        </g>
        <Blossom x={120} y={872} r={6} />
        <Blossom x={600} y={866} r={6} />
        <Blossom x={470} y={884} r={5} />
      </g>
      <g transform="translate(0 130)" className="max-md:hidden">
        <path
          d="M-10 420 C40 404 90 406 140 392 C160 386 180 376 200 360 M90 404 C100 430 96 450 104 470 M150 390 C158 372 170 362 186 356"
          fill="none"
          stroke="#7A5A48"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <Blossom x={30} y={406} />
        <Blossom x={74} y={398} r={8} />
        <Blossom x={118} y={386} />
        <Blossom x={104} y={466} r={6} />
        <Blossom x={164} y={370} r={6} />
        <Blossom x={198} y={354} r={7} />
        <Blossom x={56} y={430} r={6} />
        <path
          d="M730 440 C690 428 650 432 612 418 C596 412 580 402 566 390 M650 432 C644 454 646 470 640 488"
          fill="none"
          stroke="#7A5A48"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <Blossom x={700} y={428} r={8} />
        <Blossom x={660} y={420} />
        <Blossom x={618} y={410} r={6} />
        <Blossom x={574} y={392} r={7} />
        <Blossom x={642} y={484} r={6} />
      </g>
      <g className="fallers">
        {PETALS.map(([x, y]) => (
          <ellipse
            key={`${x}-${y}`}
            className="fall"
            cx={x}
            cy={y}
            rx="6"
            ry="3.6"
            fill="#F7BFCD"
            stroke="#E894A9"
            strokeWidth="0.8"
          />
        ))}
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
      className={`${fill} [filter:var(--scene-filter)]`}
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
