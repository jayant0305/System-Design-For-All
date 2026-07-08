export default function StaticDiagramPlaceholder({ title, description }) {
  return (
    <div
      style={{
        border: '1px dashed var(--line-strong)',
        borderRadius: 'var(--r-md)',
        padding: '38px 24px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        background: 'var(--panel-2)',
      }}
    >
      <div style={{ fontSize: 30, marginBottom: 8 }}>🛠️</div>
      <div style={{ fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-display)' }}>{title}</div>
      <div style={{ fontSize: 13.5, marginTop: 6, maxWidth: 420, marginInline: 'auto' }}>
        {description || 'Interactive version coming soon — this diagram ships as a static visual first.'}
      </div>
    </div>
  );
}
