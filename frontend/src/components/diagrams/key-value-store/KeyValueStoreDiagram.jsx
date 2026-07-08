import { useMemo, useState } from 'react';
import { hash32, RING_MAX } from '../consistent-hashing/hash.js';
import { ButtonGroup, Slider, StatBox } from '../controls/index.jsx';
import '../consistent-hashing/diagram.css';
import './kv-store.css';

const NODE_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const CX = 230;
const CY = 220;
const R = 158;

const nodeAngle = (idx) => (idx / NODE_IDS.length) * Math.PI * 2 - Math.PI / 2;
const nodeXY = (idx, r = R) => [CX + r * Math.cos(nodeAngle(idx)), CY + r * Math.sin(nodeAngle(idx))];

// preference list: the N nodes clockwise from the key's ring position (dead or alive —
// that's the point: killing a replica breaks quorum)
function preferenceList(key, n) {
  const keyFrac = hash32(key) / RING_MAX;
  const start = Math.ceil(keyFrac * NODE_IDS.length) % NODE_IDS.length;
  return Array.from({ length: n }, (_, i) => (start + i) % NODE_IDS.length);
}

export default function KeyValueStoreDiagram() {
  const [alive, setAlive] = useState(() => NODE_IDS.map(() => true));
  const [n, setN] = useState(3);
  const [w, setW] = useState(2);
  const [r, setR] = useState(2);
  const [keySeq, setKeySeq] = useState(1);
  const [lastOp, setLastOp] = useState(null); // 'write' | 'read' | null

  const key = `user:${1000 + keySeq * 37}`;
  const replicas = useMemo(() => preferenceList(key, n), [key, n]);
  const acks = replicas.filter((idx) => alive[idx]);

  const writeOk = acks.length >= w;
  const readOk = acks.length >= r;
  const strong = w + r > n;

  const keyFrac = hash32(key) / RING_MAX;
  const keyA = keyFrac * Math.PI * 2 - Math.PI / 2;
  const [kx, ky] = [CX + (R - 26) * Math.cos(keyA), CY + (R - 26) * Math.sin(keyA)];

  const toggleNode = (idx) => setAlive((prev) => prev.map((a, i) => (i === idx ? !a : a)));
  const killRandom = () => {
    const living = alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
    if (living.length <= 1) return;
    const victim = living[Math.floor(Math.random() * living.length)];
    setAlive((prev) => prev.map((a, i) => (i === victim ? false : a)));
  };

  const opStatus = lastOp === 'write' ? writeOk : lastOp === 'read' ? readOk : null;
  const opNeeded = lastOp === 'write' ? w : r;

  return (
    <div className="dg-grid">
      <div className="dg-panel">
        <h3>The Replica Ring</h3>
        <ButtonGroup
          buttons={[
            { label: `✍️ Write ${key}`, onClick: () => setLastOp('write'), variant: 'accent' },
            { label: `👓 Read ${key}`, onClick: () => setLastOp('read'), variant: 'ghost' },
            { label: '🎲 New key', onClick: () => { setKeySeq((s) => s + 1); setLastOp(null); }, variant: 'ghost' },
            { label: '💀 Kill random node', onClick: killRandom, variant: 'red' },
            { label: '❤️ Revive all', onClick: () => setAlive(NODE_IDS.map(() => true)), variant: 'green' },
          ]}
        />

        <svg viewBox="0 0 460 440" role="img" aria-label="Key-value store replica ring">
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line-strong)" strokeWidth="2" />

          {/* replica links from key to its preference list */}
          {replicas.map((idx, i) => {
            const [nx, ny] = nodeXY(idx);
            const isAlive = alive[idx];
            return (
              <line key={`link-${idx}`} x1={kx} y1={ky} x2={nx} y2={ny}
                stroke={isAlive ? 'var(--green)' : 'var(--red)'}
                strokeWidth={i === 0 ? 2.5 : 1.5}
                strokeDasharray={isAlive ? 'none' : '5 4'}
                opacity="0.55" />
            );
          })}

          {/* the key */}
          <circle cx={kx} cy={ky} r="7" fill="var(--topic-accent)" stroke="var(--bg)" strokeWidth="2.5" />
          <text x={kx} y={ky - 15} fill="var(--topic-accent)" fontSize="12" fontWeight="700"
            textAnchor="middle" fontFamily="var(--font-mono)">{key}</text>

          {/* nodes */}
          {NODE_IDS.map((id, idx) => {
            const [nx, ny] = nodeXY(idx);
            const isReplica = replicas.includes(idx);
            const isAlive = alive[idx];
            return (
              <g key={id} onClick={() => toggleNode(idx)} style={{ cursor: 'pointer' }}>
                <circle cx={nx} cy={ny} r="17"
                  fill={isAlive ? (isReplica ? 'color-mix(in srgb, var(--green) 30%, var(--panel-solid))' : 'var(--panel-solid)') : 'color-mix(in srgb, var(--red) 18%, var(--panel-solid))'}
                  stroke={isAlive ? (isReplica ? 'var(--green)' : 'var(--line-strong)') : 'var(--red)'}
                  strokeWidth={isReplica ? 2.5 : 1.5} />
                <text x={nx} y={ny + 1} fill={isAlive ? 'var(--text)' : 'var(--red)'} fontSize="14"
                  fontWeight="800" textAnchor="middle" dominantBaseline="middle"
                  fontFamily="var(--font-display)">
                  {isAlive ? id : '✕'}
                </text>
                {isReplica && (
                  <text x={nx} y={ny + 30} fill={isAlive ? 'var(--green)' : 'var(--red)'} fontSize="10"
                    fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
                    {isAlive ? 'replica ✓' : 'replica ✕'}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <p className="dg-note">
          The key's data lives on the <b>next {n} nodes clockwise</b> (its preference list).
          <b> Click any node</b> to kill or revive it and watch quorum react.
        </p>
      </div>

      <div className="dg-panel">
        <h3>Quorum Math (N / W / R)</h3>
        <Slider label="N — replicas per key" min={1} max={6} value={n}
          onChange={(v) => { setN(v); setW((cur) => Math.min(cur, v)); setR((cur) => Math.min(cur, v)); }} />
        <Slider label="W — write acks needed" min={1} max={n} value={w} onChange={setW} />
        <Slider label="R — read responses needed" min={1} max={n} value={r} onChange={setR} />

        <div className="dg-stats" style={{ marginTop: 14 }}>
          <StatBox value={`${acks.length}/${n}`} label="Replicas alive" />
          <StatBox value={strong ? 'W+R > N ✓' : 'W+R ≤ N'} label={strong ? 'Strong reads guaranteed' : 'Stale reads possible'} />
        </div>

        <div className="kv-quorums">
          <div className={`kv-quorum ${writeOk ? 'ok' : 'fail'}`}>
            <div className="kv-quorum-title">Write quorum</div>
            <div className="kv-quorum-value">{acks.length} of {w} acks {writeOk ? '→ ✓ committed' : '→ ✕ FAILS'}</div>
          </div>
          <div className={`kv-quorum ${readOk ? 'ok' : 'fail'}`}>
            <div className="kv-quorum-title">Read quorum</div>
            <div className="kv-quorum-value">{acks.length} of {r} replies {readOk ? '→ ✓ serves' : '→ ✕ FAILS'}</div>
          </div>
        </div>

        {lastOp && (
          <div className={`kv-op ${opStatus ? 'ok' : 'fail'}`}>
            {lastOp === 'write' ? '✍️ WRITE' : '👓 READ'} <code>{key}</code>:{' '}
            {opStatus
              ? `${acks.length} alive replica${acks.length > 1 ? 's' : ''} responded (needed ${opNeeded}) — success.`
              : `only ${acks.length} alive replica${acks.length === 1 ? '' : 's'} (needed ${opNeeded}) — the coordinator returns an error.`}
          </div>
        )}

        <p className="dg-note">
          <b>W+R &gt; N</b> forces read and write sets to overlap on at least one replica, so every read
          sees the newest write. Dynamo-style stores tune these three dials: W=N,R=1 → fast reads;
          W=1 → fast writes but risky; W=R=quorum → balanced. Kill replicas above to see each choice break.
        </p>
      </div>
    </div>
  );
}
