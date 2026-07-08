import { useMemo, useState } from 'react';
import { hash32 } from './hash.js';

// Pure ring math: given servers + vnode count, produce sorted ring points and a lookup.
export function buildRing(servers, vnodes) {
  const points = [];
  for (const s of servers) {
    for (let i = 0; i < vnodes; i++) {
      points.push({ pos: hash32(`${s}#vn${i}`), server: s });
    }
  }
  points.sort((a, b) => a.pos - b.pos);
  return points;
}

export function lookupServer(points, key) {
  if (points.length === 0) return null;
  const p = hash32(key);
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (points[m].pos < p) lo = m + 1;
    else hi = m;
  }
  if (lo === points.length) lo = 0; // wrap around the ring
  return points[lo].server;
}

export function useConsistentHashing(initialServers = 4, initialVnodes = 60) {
  const [servers, setServers] = useState(() =>
    Array.from({ length: initialServers }, (_, i) => `s${i + 1}`),
  );
  const [vnodes, setVnodes] = useState(initialVnodes);

  const points = useMemo(() => buildRing(servers, vnodes), [servers, vnodes]);

  const addServer = () => {
    // derive the name inside the updater: rapid clicks each see the latest list
    // (no stale duplicates), and numbering continues from the highest live server
    // (after removing down to s1, the next add is s2 — not a leftover counter value)
    setServers((prev) => {
      const next = Math.max(0, ...prev.map((s) => Number(s.slice(1)) || 0)) + 1;
      return [...prev, `s${next}`];
    });
  };

  const removeServer = () => {
    setServers((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const getServer = (key) => lookupServer(points, key);

  return { servers, vnodes, setVnodes, points, addServer, removeServer, getServer };
}
