import { useRef, useState } from 'react';
import { ButtonGroup, Slider, StatBox } from '../controls/index.jsx';
import '../consistent-hashing/diagram.css';
import './unique-id.css';

// Snowflake layout: 1 sign | 41 timestamp(ms) | 5 datacenter | 5 machine | 12 sequence
const EPOCH = 1704067200000n; // 2024-01-01, our custom epoch

const FIELDS = [
  { name: 'sign', bits: 1, color: 'var(--text-faint)', desc: 'Always 0 — keeps the ID a positive signed 64-bit integer.' },
  { name: 'timestamp', bits: 41, color: 'var(--sky)', desc: 'Milliseconds since a custom epoch. 41 bits ≈ 69 years of IDs. Leading bits ⇒ IDs sort by creation time.' },
  { name: 'datacenter', bits: 5, color: 'var(--purple)', desc: '2⁵ = 32 datacenters — no coordination needed between them.' },
  { name: 'machine', bits: 5, color: 'var(--amber)', desc: '2⁵ = 32 machines per datacenter, each generating independently.' },
  { name: 'sequence', bits: 12, color: 'var(--green)', desc: '2¹² = 4,096 IDs per millisecond per machine — resets every ms.' },
];

function makeGenerator(dc, machine) {
  let lastMs = -1n;
  let seq = 0n;
  return () => {
    let ms = BigInt(Date.now()) - EPOCH;
    if (ms === lastMs) {
      seq = (seq + 1n) & 4095n;
      if (seq === 0n) ms += 1n; // sequence exhausted: borrow the next ms (simplified wait)
    } else {
      seq = 0n;
    }
    lastMs = ms;
    const id = (ms << 22n) | (BigInt(dc) << 17n) | (BigInt(machine) << 12n) | seq;
    return { id, ms, dc, machine, seq: Number(seq) };
  };
}

function decompose(id) {
  return {
    ms: id >> 22n,
    dc: Number((id >> 17n) & 31n),
    machine: Number((id >> 12n) & 31n),
    seq: Number(id & 4095n),
  };
}

export default function UniqueIdGenerationDiagram() {
  const [dc, setDc] = useState(1);
  const [machine, setMachine] = useState(7);
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [hoverField, setHoverField] = useState(null);
  const totalRef = useRef(0);
  const seenRef = useRef(new Set());
  const collisionsRef = useRef(0);
  // one persistent generator per (dc, machine) — a fresh generator per click would
  // restart the sequence and collide within the same millisecond, the exact
  // "duplicate machine ID" failure Snowflake deployments must avoid
  const gensRef = useRef({});
  const getGen = (d, m) => {
    const k = `${d}:${m}`;
    if (!gensRef.current[k]) gensRef.current[k] = makeGenerator(d, m);
    return gensRef.current[k];
  };

  const record = (generated) => {
    for (const g of generated) {
      totalRef.current += 1;
      const key = g.id.toString();
      if (seenRef.current.has(key)) collisionsRef.current += 1;
      seenRef.current.add(key);
    }
    setRows((prev) => [...generated, ...prev].slice(0, 12));
    setSelected(generated[0]);
  };

  const generateOne = () => record([getGen(dc, machine)()]);

  const generateBurst = () => {
    const gen = getGen(dc, machine);
    record(Array.from({ length: 8 }, () => gen()));
  };

  const generateFleet = () => {
    // three machines generating "simultaneously" — interleaved, zero coordination
    const gens = [
      getGen(dc, machine),
      getGen(dc, (machine + 1) % 32),
      getGen((dc + 1) % 32, 3),
    ];
    const out = [];
    for (let round = 0; round < 3; round++) for (const gen of gens) out.push(gen());
    record(out);
  };

  const shown = selected ?? rows[0] ?? null;
  const parts = shown ? decompose(shown.id) : null;
  // Snowflake promises k-sorted (by time), not total order: compare timestamp bits only
  const sorted =
    rows.length < 2 || rows.every((r, i) => i === 0 || rows[i - 1].id >> 22n >= r.id >> 22n);

  return (
    <div className="dg-grid">
      <div className="dg-panel">
        <h3>Anatomy of a Snowflake ID (64 bits)</h3>

        <div className="uid-bits">
          {FIELDS.map((f) => (
            <div
              key={f.name}
              className={`uid-field ${hoverField === f.name ? 'hot' : ''}`}
              style={{ flexGrow: f.bits, background: `color-mix(in srgb, ${f.color} 22%, transparent)`, borderColor: f.color }}
              onMouseEnter={() => setHoverField(f.name)}
              onMouseLeave={() => setHoverField(null)}
            >
              <span className="uid-field-name" style={{ color: f.color }}>{f.name}</span>
              <span className="uid-field-bits">{f.bits}b</span>
            </div>
          ))}
        </div>
        <p className="dg-note uid-field-desc">
          {FIELDS.find((f) => f.name === hoverField)?.desc ??
            'Hover a segment — every ID packs when, where, and which into one sortable 64-bit integer.'}
        </p>

        <Slider label="Datacenter ID (5 bits)" min={0} max={31} value={dc} onChange={setDc} />
        <Slider label="Machine ID (5 bits)" min={0} max={31} value={machine} onChange={setMachine} />

        <ButtonGroup
          buttons={[
            { label: '❄️ Generate 1', onClick: generateOne, variant: 'accent' },
            { label: '⚡ Burst ×8 (same ms)', onClick: generateBurst, variant: 'green' },
            { label: '🌐 3 machines at once', onClick: generateFleet, variant: 'ghost' },
          ]}
        />

        {shown && parts && (
          <div className="uid-decoded">
            <div className="uid-decoded-id">{shown.id.toString()}</div>
            <div className="uid-decoded-parts">
              <span style={{ color: 'var(--sky)' }}>t+{parts.ms.toString()}ms</span>
              <span style={{ color: 'var(--purple)' }}>dc {parts.dc}</span>
              <span style={{ color: 'var(--amber)' }}>machine {parts.machine}</span>
              <span style={{ color: 'var(--green)' }}>seq {parts.seq}</span>
            </div>
          </div>
        )}
      </div>

      <div className="dg-panel">
        <h3>Generated IDs</h3>
        <div className="dg-stats">
          <StatBox value={totalRef.current} label="IDs generated" />
          <StatBox value={collisionsRef.current === 0 ? '0 ✓' : collisionsRef.current} label="Collisions" />
        </div>
        <div className="dg-stats" style={{ marginTop: 10 }}>
          <StatBox value={sorted ? 'yes ✓' : 'no'} label="k-sorted by time?" />
          <StatBox value="4,096/ms" label="Max per machine" />
        </div>

        <table className="dg-table uid-table">
          <thead>
            <tr><th>ID</th><th>node</th><th>seq</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const p = decompose(row.id);
              const isSel = shown && row.id === shown.id;
              return (
                <tr key={row.id.toString()} className={isSel ? 'uid-sel' : ''} onClick={() => setSelected(row)}>
                  <td className="uid-id-cell">{row.id.toString()}</td>
                  <td><span style={{ color: 'var(--purple)' }}>dc{p.dc}</span>·<span style={{ color: 'var(--amber)' }}>m{p.machine}</span></td>
                  <td style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>{p.seq}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={3} style={{ color: 'var(--text-faint)', textAlign: 'center', padding: 18 }}>
                Generate some IDs — click a row to decode it.
              </td></tr>
            )}
          </tbody>
        </table>

        <p className="dg-note">
          <b>Burst ×8</b> lands in the same millisecond — watch the <b style={{ color: 'var(--green)' }}>sequence</b> climb
          0→7 instead of colliding. <b>3 machines at once</b> proves independence: different machine bits
          guarantee uniqueness with <b>zero coordination</b>, and the timestamp bits keep everything
          roughly time-sorted — exactly why Twitter built Snowflake instead of using a central
          ticket server.
        </p>
      </div>
    </div>
  );
}
