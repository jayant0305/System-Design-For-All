import { useMemo, useState } from 'react';
import { ButtonGroup, CompareBars, Legend, Slider, StatBox } from '../controls/index.jsx';
import { hash32 } from './hash.js';
import RingSvg, { SERVER_COLORS } from './RingSvg.jsx';
import { buildRing, lookupServer, useConsistentHashing } from './useConsistentHashing.js';
import './diagram.css';

const makeKeys = (n) =>
  Array.from({ length: n }, (_, i) => `key_${Math.floor(Math.random() * 100000)}_${i}`);

export default function ConsistentHashingDiagram() {
  const { servers, vnodes, setVnodes, points, addServer, removeServer } = useConsistentHashing(4, 60);
  const [numKeys, setNumKeys] = useState(18);
  const [sampleKeys, setSampleKeys] = useState(() => makeKeys(18));
  const [sim, setSim] = useState(null);

  const colorFor = (server) => SERVER_COLORS[servers.indexOf(server) % SERVER_COLORS.length];

  // distribution over a large virtual keyset for accurate stats
  const dist = useMemo(() => {
    const N = 6000;
    const counts = Object.fromEntries(servers.map((s) => [s, 0]));
    for (let i = 0; i < N; i++) counts[lookupServer(points, `vk_${i}`)]++;
    const vals = Object.values(counts);
    return { counts, total: N, spread: Math.max(...vals) - Math.min(...vals), max: Math.max(...vals, 1) };
  }, [servers, points]);

  const simulate = () => {
    const N = 10000;
    const keys = Array.from({ length: N }, (_, i) => `simkey_${i}`);

    const before = keys.map((k) => lookupServer(points, k));
    const grown = buildRing([...servers, '__sim__'], vnodes);
    let chMoved = 0;
    keys.forEach((k, i) => { if (lookupServer(grown, k) !== before[i]) chMoved++; });

    const n = servers.length;
    let modMoved = 0;
    for (const k of keys) if (hash32(k) % n !== hash32(k) % (n + 1)) modMoved++;

    setSim({ ch: (chMoved / N) * 100, mod: (modMoved / N) * 100, from: n });
  };

  return (
    <div className="dg-grid">
      <div className="dg-panel">
        <h3>The Hash Ring</h3>
        <ButtonGroup
          buttons={[
            { label: '+ Add server', onClick: addServer, variant: 'green' },
            { label: '− Remove last', onClick: removeServer, variant: 'red' },
            { label: '↺ Reshuffle keys', onClick: () => setSampleKeys(makeKeys(numKeys)), variant: 'ghost' },
          ]}
        />
        <Slider label="Virtual nodes / server" min={1} max={200} value={vnodes} onChange={setVnodes} />
        <Slider
          label="Sample keys on ring"
          min={6}
          max={60}
          value={numKeys}
          onChange={(v) => { setNumKeys(v); setSampleKeys(makeKeys(v)); }}
        />
        <RingSvg servers={servers} points={points} sampleKeys={sampleKeys} />
        <Legend
          items={[
            ...servers.map((s) => ({ color: colorFor(s), label: s })),
            { color: 'var(--text)', label: 'sample key' },
          ]}
        />
        <p className="dg-note">
          Each key walks <b>clockwise</b> to the next server marker. Virtual nodes (faint ticks)
          scatter each server around the ring so slices stay even.
        </p>
      </div>

      <div className="dg-panel">
        <h3>Distribution &amp; Stats</h3>
        <div className="dg-stats">
          <StatBox value={servers.length} label="Physical servers" />
          <StatBox value={dist.spread} label="Spread (max−min load)" />
        </div>

        <table className="dg-table">
          <thead>
            <tr><th>Server</th><th>Keys</th><th style={{ width: '42%' }}>Load</th></tr>
          </thead>
          <tbody>
            {servers.map((s) => {
              const n = dist.counts[s];
              return (
                <tr key={s}>
                  <td><span className="dg-dot" style={{ background: colorFor(s), marginRight: 6 }} />{s}</td>
                  <td>{n} <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>({((n / dist.total) * 100).toFixed(1)}%)</span></td>
                  <td><div className="dg-bar" style={{ width: `${(n / dist.max) * 100}%`, background: colorFor(s) }} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="dg-compare-box">
          <h4>Add-a-server impact: Consistent vs Modulo</h4>
          <p className="dg-note" style={{ marginTop: 0 }}>
            Simulated on 10,000 keys. Add one server and measure how many keys move.
          </p>
          <ButtonGroup buttons={[{ label: '▶ Simulate adding 1 server', onClick: simulate, variant: 'accent' }]} />
          <CompareBars
            rows={[
              { name: 'Consistent', pct: sim?.ch ?? 0, color: 'var(--green)', text: sim ? `${sim.ch.toFixed(1)}%` : '—' },
              { name: 'Modulo', pct: sim?.mod ?? 0, color: 'var(--red)', text: sim ? `${sim.mod.toFixed(1)}%` : '—' },
            ]}
          />
          <p className="dg-note">
            {sim ? (
              <>Adding 1 server to {sim.from}: <b style={{ color: 'var(--green)' }}>consistent moved {sim.ch.toFixed(1)}%</b> vs{' '}
                <b style={{ color: 'var(--red)' }}>modulo moved {sim.mod.toFixed(1)}%</b>. That gap is why distributed
                caches and databases use consistent hashing.</>
            ) : (
              <>Modulo puts <code>N</code> in the formula, so changing N reshuffles almost everything.
                Consistent hashing never does — only the new server's arc moves.</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
