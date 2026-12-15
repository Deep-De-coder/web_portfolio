import React from 'react';

const ORNAMENTS = [
  [48, 50, '#e5484d'], [70, 54, '#ffd76a'], [40, 86, '#7cc4ff'], [62, 80, '#e5484d'],
  [82, 90, '#ffd76a'], [30, 126, '#ffd76a'], [52, 118, '#7cc4ff'], [76, 124, '#e5484d'], [94, 132, '#7cc4ff'],
];

// Christmas tree, snowman and a snow drift along the bottom of the winter
// brief. Pure decoration, drawn under the falling snow.
export default function WinterScene() {
  return (
    <div className="brief-scene" aria-hidden="true">
      <svg className="brief-scene__tree" viewBox="0 0 120 165">
        <polygon points="60,74 8,142 112,142" fill="#1f6446" />
        <polygon points="60,40 22,98 98,98" fill="#237050" />
        <polygon points="60,14 34,60 86,60" fill="#287a58" />
        <rect x="52" y="142" width="16" height="22" fill="#5b3a24" />
        {ORNAMENTS.map(([cx, cy, fill]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.6" fill={fill} />
        ))}
        <polygon
          className="brief-scene__star"
          points="60,0 63.5,8 72,8.5 65.5,14 67.5,22 60,17.5 52.5,22 54.5,14 48,8.5 56.5,8"
          fill="#ffd76a"
        />
      </svg>

      <svg className="brief-scene__snowman" viewBox="0 0 120 165">
        <defs>
          <radialGradient id="brief-snowball" cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#b9c8de" />
          </radialGradient>
        </defs>
        <line x1="38" y1="82" x2="8" y2="62" stroke="#5b3a24" strokeWidth="3" strokeLinecap="round" />
        <line x1="82" y1="82" x2="112" y2="60" stroke="#5b3a24" strokeWidth="3" strokeLinecap="round" />
        <circle cx="60" cy="128" r="34" fill="url(#brief-snowball)" />
        <circle cx="60" cy="82" r="25" fill="url(#brief-snowball)" />
        <circle cx="60" cy="44" r="18" fill="url(#brief-snowball)" />
        <circle cx="54" cy="40" r="2" fill="#1a1d24" />
        <circle cx="66" cy="40" r="2" fill="#1a1d24" />
        <polygon points="60,45 77,48.5 60,50" fill="#f08a24" />
        <rect x="42" y="57" width="36" height="8" rx="3" fill="#d64545" />
        <rect x="64" y="60" width="8" height="22" rx="2" fill="#c13c3c" />
        {[74, 86, 98].map(cy => <circle key={cy} cx="60" cy={cy} r="2.5" fill="#1a1d24" />)}
        <rect x="40" y="25" width="40" height="5" rx="1.5" fill="#1c1f26" />
        <rect x="47" y="4" width="26" height="22" fill="#1c1f26" />
        <rect x="47" y="20" width="26" height="4" fill="#d64545" />
      </svg>

      <svg className="brief-scene__ground" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id="brief-drift" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dde7f5" />
            <stop offset="100%" stopColor="#9aaecb" />
          </linearGradient>
        </defs>
        <path d="M0 58 Q 240 18 480 46 T 960 40 T 1440 30 V120 H0 Z" fill="url(#brief-drift)" />
      </svg>
    </div>
  );
}

const LIGHT_COLORS = ['#ff5a5f', '#ffd76a', '#5fd38d', '#7cc4ff'];
const LIGHT_WIRE = '#2c4536';

// Drawn for a tile's top-left corner: its edges run along x = 16 and y = 16,
// and its corner radius is 24. Each bulb is [x, y, angle it points outward].
const BULBS = [
  [212, 16, 0], [180, 16, -4], [148, 16, 4], [116, 16, -4], [84, 16, 4], [54, 16, -6],
  [23, 23, -45],
  [16, 54, -84], [16, 84, -96], [16, 114, -86],
];
const WIRE = 'M228 16 Q220 22 212 16 Q196 22 180 16 Q164 22 148 16 Q132 22 116 16 Q100 22 84 16 '
  + 'Q69 22 54 16 Q39.8 25.4 23 23 Q25.4 39.8 16 54 Q22 69 16 84 Q22 99 16 114 Q22 122 16 130';

// A string of Christmas lights round one corner of a tile: tl (top left) or
// br (bottom right, the same string turned half a turn).
export function ChristmasLights({ corner = 'tl' }) {
  const glow = i => `brief-lights-${corner}-${i}`;
  return (
    <svg className={`brief-lights brief-lights--${corner}`} viewBox="0 0 240 140" aria-hidden="true">
      <defs>
        {LIGHT_COLORS.map((c, i) => (
          <radialGradient key={c} id={glow(i)}>
            <stop offset="0" stopColor={c} stopOpacity="0.8" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <path d={WIRE} fill="none" stroke={LIGHT_WIRE} strokeWidth="1.8" strokeLinecap="round" />
      {BULBS.map(([x, y, angle], i) => {
        const c = i % LIGHT_COLORS.length;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`}>
            <g className="brief-lights__bulb" style={{ '--i': i }}>
              <circle cy="-10" r="11" fill={`url(#${glow(c)})`} />
              <ellipse cy="-10" rx="3.8" ry="6.2" fill={LIGHT_COLORS[c]} />
              <ellipse cx="-1.3" cy="-12" rx="1" ry="2.2" fill="#fff" opacity="0.6" />
            </g>
            <rect x="-2.5" y="-4.5" width="5" height="5" rx="1.2" fill={LIGHT_WIRE} />
          </g>
        );
      })}
    </svg>
  );
}
