import './controls.css';

export function Slider({ label, min, max, value, onChange, format = (v) => v }) {
  return (
    <div className="dg-row">
      <label>{label}</label>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="dg-value">{format(value)}</span>
    </div>
  );
}

export function ButtonGroup({ buttons }) {
  // buttons: [{ label, onClick, variant: 'green'|'red'|'accent'|'ghost' }]
  return (
    <div className="dg-buttons">
      {buttons.map((b) => (
        <button key={b.label} className={`dg-btn dg-btn-${b.variant || 'ghost'}`} onClick={b.onClick}>
          {b.label}
        </button>
      ))}
    </div>
  );
}

export function StatBox({ value, label }) {
  return (
    <div className="dg-stat">
      <div className="num">{value}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}

export function Legend({ items }) {
  // items: [{ color, label }]
  return (
    <div className="dg-legend">
      {items.map((it) => (
        <span key={it.label}>
          <span className="dg-dot" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

export function CompareBars({ rows }) {
  // rows: [{ name, pct, color, text }]
  return (
    <div>
      {rows.map((r) => (
        <div className="dg-compare-row" key={r.name}>
          <div className="name">{r.name}</div>
          <div className="track">
            <div className="fill" style={{ width: `${Math.max(r.pct, 0)}%`, background: r.color }}>
              {r.text ?? `${r.pct.toFixed(1)}%`}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
