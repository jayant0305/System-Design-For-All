import { RING_MAX, hash32 } from './hash.js';
import { lookupServer } from './useConsistentHashing.js';

export const SERVER_COLORS = [
  '#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#f87171',
  '#fb923c', '#22d3ee', '#e879f9', '#4ade80', '#facc15',
];

const CX = 230;
const CY = 230;
const R = 170;

const angleOf = (pos) => (pos / RING_MAX) * Math.PI * 2 - Math.PI / 2; // 0 at top, clockwise
const pointOn = (r, pos) => {
  const a = angleOf(pos);
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};

export default function RingSvg({ servers, points, sampleKeys, compact = false }) {
  const colorFor = (server) => SERVER_COLORS[servers.indexOf(server) % SERVER_COLORS.length];

  // one bold marker per physical server at its first vnode
  const seen = new Set();
  const serverMarkers = points.filter((pt) => {
    if (seen.has(pt.server)) return false;
    seen.add(pt.server);
    return true;
  });

  return (
    <svg viewBox="0 0 460 460" role="img" aria-label="Consistent hashing ring">
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line-strong)" strokeWidth="2" />

      {points.map((pt, i) => {
        const [x1, y1] = pointOn(R - 6, pt.pos);
        const [x2, y2] = pointOn(R + 6, pt.pos);
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
            stroke={colorFor(pt.server)} strokeWidth="1.5" opacity="0.32" />
        );
      })}

      {sampleKeys.map((k) => {
        const pos = hash32(k);
        const server = lookupServer(points, k);
        const [ix, iy] = pointOn(R - 16, pos);
        return (
          <g key={k}>
            <line x1={ix} y1={iy} x2={CX} y2={CY} stroke={colorFor(server)} strokeWidth="1" opacity="0.13" />
            <circle cx={ix} cy={iy} r="3.2" fill="var(--text)" opacity="0.9" />
          </g>
        );
      })}

      {serverMarkers.map((pt) => {
        const [x, y] = pointOn(R, pt.pos);
        const [lx, ly] = pointOn(R + 22, pt.pos);
        return (
          <g key={pt.server}>
            <circle cx={x} cy={y} r="6.5" fill={colorFor(pt.server)} stroke="var(--bg)" strokeWidth="2.5" />
            <text x={lx} y={ly} fill={colorFor(pt.server)} fontSize="13" fontWeight="700"
              textAnchor="middle" dominantBaseline="middle" fontFamily="var(--font-mono)">
              {pt.server}
            </text>
          </g>
        );
      })}

      <circle cx={CX} cy={CY} r="3" fill="var(--text-faint)" />
      {!compact && (
        <text x={CX} y={CY - 10} fill="var(--text-faint)" fontSize="11" textAnchor="middle"
          fontFamily="var(--font-mono)">
          0 / 2³²
        </text>
      )}
    </svg>
  );
}
