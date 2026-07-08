import { useEffect, useRef, useState } from 'react';
import { ButtonGroup, CompareBars, Slider, StatBox } from '../controls/index.jsx';
import '../consistent-hashing/diagram.css';
import './rate-limit.css';

const TICK_MS = 100;

export default function RateLimitAlgorithmsDiagram() {
  const [bucketSize, setBucketSize] = useState(10);
  const [refillRate, setRefillRate] = useState(1);
  const [windowLimit, setWindowLimit] = useState(10);
  const windowSecs = 10;

  // simulation state lives in a ref (ticked at 10Hz); mirrored to render state
  const simRef = useRef({
    now: 0,
    tokens: 10,
    windowStart: 0,
    windowCount: 0,
    tb: { ok: 0, no: 0 },
    fw: { ok: 0, no: 0 },
    log: [],
    attack: null, // { phase, firedBefore, firedAfter, result }
  });
  const [view, setView] = useState({ ...simRef.current });

  // keep live params readable inside the interval without re-subscribing
  const paramsRef = useRef({ bucketSize, refillRate, windowLimit });
  paramsRef.current = { bucketSize, refillRate, windowLimit };

  const fireRequests = (n) => {
    const s = simRef.current;
    const { windowLimit: N } = paramsRef.current;
    const passed = { tbOk: 0, fwOk: 0 };
    for (let i = 0; i < n; i++) {
      const tbOk = s.tokens >= 1;
      if (tbOk) {
        s.tokens -= 1;
        passed.tbOk++;
      }
      s.tb[tbOk ? 'ok' : 'no']++;

      const fwOk = s.windowCount < N;
      if (fwOk) {
        s.windowCount += 1;
        passed.fwOk++;
      }
      s.fw[fwOk ? 'ok' : 'no']++;

      s.log.push({ t: s.now, tb: tbOk, fw: fwOk });
    }
    if (s.log.length > 40) s.log = s.log.slice(-40);
    return passed;
  };

  useEffect(() => {
    // wall-clock time, not tick-counting: background-throttled tabs fire timers
    // rarely, so each tick must advance the sim by real elapsed time
    let lastMs = performance.now();
    const id = setInterval(() => {
      const s = simRef.current;
      const { bucketSize: B, refillRate: R, windowLimit: N } = paramsRef.current;
      const nowMs = performance.now();
      const dt = (nowMs - lastMs) / 1000;
      lastMs = nowMs;
      s.now += dt;

      // token bucket: continuous refill
      s.tokens = Math.min(B, s.tokens + R * dt);

      // fixed window: reset at each clock-aligned boundary (handles multi-window jumps)
      if (s.now - s.windowStart >= windowSecs) {
        s.windowStart = Math.floor(s.now / windowSecs) * windowSecs;
        s.windowCount = 0;
      }

      // boundary attack: N requests at absolute times T-0.5 and T+0.2 around a reset
      if (s.attack) {
        if (s.attack.phase === 'waiting') {
          if (s.attack.resetAt == null || s.now >= s.attack.resetAt) {
            // (re)schedule against the next boundary; count misses from oversleeping
            if (s.attack.resetAt != null) s.attack.misses = (s.attack.misses || 0) + 1;
            s.attack.resetAt = s.windowStart + windowSecs;
          }
          // fire "before" once we're close to the boundary; throttled tabs tick rarely,
          // so widen the acceptable closeness after each missed boundary
          const closeness = Math.min(1 + (s.attack.misses || 0) * 2, 6);
          if (s.attack.resetAt - s.now <= closeness) {
            const before = fireRequests(N);
            s.attack = { phase: 'fired_before', ...before, resetAt: s.attack.resetAt, firedBeforeAt: s.now };
          }
        } else if (s.attack.phase === 'fired_before' && s.now >= s.attack.resetAt + 0.2) {
          const after = fireRequests(N);
          s.attack = {
            phase: 'done',
            result: {
              fw: s.attack.fwOk + after.fwOk,
              tb: s.attack.tbOk + after.tbOk,
              intended: N,
              elapsed: Math.max(0.1, s.now - s.attack.firedBeforeAt),
            },
          };
        }
      }

      setView({ ...s, tb: { ...s.tb }, fw: { ...s.fw }, log: [...s.log], attack: s.attack && { ...s.attack } });
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const reset = () => {
    const s = simRef.current;
    s.tokens = paramsRef.current.bucketSize;
    s.windowCount = 0;
    s.tb = { ok: 0, no: 0 };
    s.fw = { ok: 0, no: 0 };
    s.log = [];
    s.attack = null;
  };

  const startAttack = () => {
    simRef.current.attack = { phase: 'waiting' };
  };

  const s = view;
  const untilReset = Math.max(0, windowSecs - (s.now - s.windowStart));
  const bucketPct = (s.tokens / bucketSize) * 100;
  const windowPct = (s.windowCount / windowLimit) * 100;
  const attackDone = s.attack?.phase === 'done';

  return (
    <div className="dg-grid">
      <div className="dg-panel">
        <h3>Fire Traffic</h3>
        <ButtonGroup
          buttons={[
            { label: '→ 1 request', onClick: () => fireRequests(1), variant: 'accent' },
            { label: '⚡ Burst ×5', onClick: () => fireRequests(5), variant: 'accent' },
            { label: '🌊 Flood ×15', onClick: () => fireRequests(15), variant: 'red' },
            { label: '↺ Reset', onClick: reset, variant: 'ghost' },
          ]}
        />
        <Slider label="Bucket size (B)" min={2} max={30} value={bucketSize} onChange={setBucketSize} />
        <Slider label="Refill rate (tokens/s)" min={1} max={10} value={refillRate} onChange={setRefillRate} />
        <Slider label={`Window limit (per ${windowSecs}s)`} min={2} max={30} value={windowLimit} onChange={setWindowLimit} />

        <div className="rl-visuals">
          <div className="rl-algo">
            <div className="rl-algo-name" style={{ color: 'var(--green)' }}>Token Bucket</div>
            <div className="rl-bucket">
              <div className="rl-bucket-fill" style={{ height: `${bucketPct}%` }} />
              <div className="rl-bucket-label">{s.tokens.toFixed(1)}<span>/{bucketSize} tokens</span></div>
            </div>
            <div className="rl-algo-sub">refills {refillRate}/s continuously</div>
          </div>

          <div className="rl-algo">
            <div className="rl-algo-name" style={{ color: 'var(--amber)' }}>Fixed Window</div>
            <div className="rl-window">
              <div className="rl-window-fill" style={{ width: `${windowPct}%` }} />
              <div className="rl-window-label">{s.windowCount}<span>/{windowLimit} used</span></div>
            </div>
            <div className="rl-window-timer">
              window resets in <b>{untilReset.toFixed(1)}s</b>
              <div className="rl-timer-track"><div className="rl-timer-fill" style={{ width: `${(untilReset / windowSecs) * 100}%` }} /></div>
            </div>
          </div>
        </div>

        <div className="rl-log">
          <div className="rl-log-row">
            <span className="rl-log-name">TB</span>
            {s.log.map((e, i) => <span key={i} className={`rl-dot ${e.tb ? 'ok' : 'no'}`} />)}
          </div>
          <div className="rl-log-row">
            <span className="rl-log-name">FW</span>
            {s.log.map((e, i) => <span key={i} className={`rl-dot ${e.fw ? 'ok' : 'no'}`} />)}
          </div>
        </div>
        <p className="dg-note">Every request hits <b>both algorithms simultaneously</b> — green passed, red got a 429.</p>
      </div>

      <div className="dg-panel">
        <h3>Scoreboard</h3>
        <div className="dg-stats">
          <StatBox value={`${s.tb.ok} / ${s.tb.ok + s.tb.no}`} label="Token bucket allowed" />
          <StatBox value={`${s.fw.ok} / ${s.fw.ok + s.fw.no}`} label="Fixed window allowed" />
        </div>

        <div className="dg-compare-box">
          <h4>The Boundary Attack</h4>
          <p className="dg-note" style={{ marginTop: 0 }}>
            Fires {windowLimit} requests right <b>before</b> the window resets and {windowLimit} right{' '}
            <b>after</b> — the classic fixed-window exploit. Watch how many sneak through each algorithm
            in ~1 second.
          </p>
          <ButtonGroup
            buttons={[{
              label: s.attack && !attackDone ? '⏳ attacking…' : '💥 Run boundary attack',
              onClick: startAttack,
              variant: 'red',
            }]}
          />
          <CompareBars
            rows={[
              {
                name: 'Fixed window',
                pct: attackDone ? Math.min(100, (s.attack.result.fw / (windowLimit * 2)) * 100) : 0,
                color: 'var(--red)',
                text: attackDone ? `${s.attack.result.fw} passed` : '—',
              },
              {
                name: 'Token bucket',
                pct: attackDone ? Math.min(100, (s.attack.result.tb / (windowLimit * 2)) * 100) : 0,
                color: 'var(--green)',
                text: attackDone ? `${s.attack.result.tb} passed` : '—',
              },
            ]}
          />
          <p className="dg-note">
            {attackDone ? (
              <>Intended limit: <b>{s.attack.result.intended} per {windowSecs}s</b>. Fixed window let{' '}
                <b style={{ color: 'var(--red)' }}>{s.attack.result.fw}</b> through in{' '}
                {s.attack.result.elapsed.toFixed(1)}s —{' '}
                {s.attack.result.fw >= windowLimit * 2 ? 'a full 2× breach' : 'nearly double'} — because the
                counter resets at the boundary. Token bucket only had{' '}
                <b style={{ color: 'var(--green)' }}>{s.attack.result.tb}</b> tokens to give.</>
            ) : (
              <>100 requests at 0:59 + 100 at 1:01 = 200 in two seconds. That's the boundary problem —
                run the attack to reproduce it live.</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
