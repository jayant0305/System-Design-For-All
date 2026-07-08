import { Suspense } from 'react';
import { DIAGRAM_REGISTRY } from './registry.js';
import StaticDiagramPlaceholder from './static/StaticDiagramPlaceholder.jsx';

export default function DiagramFrame({ diagram }) {
  const Component = diagram.is_interactive ? DIAGRAM_REGISTRY[diagram.component_key] : null;

  return (
    <section style={{ margin: '34px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <span className="pill">{diagram.is_interactive ? '⚡ interactive playground' : 'diagram'}</span>
      </div>
      <h2 style={{ fontSize: 22, marginBottom: 6 }}>{diagram.title}</h2>
      {diagram.description && (
        <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: 18, fontSize: 15 }}>
          {diagram.description}
        </p>
      )}
      {Component ? (
        <Suspense fallback={<div style={{ color: 'var(--text-muted)', padding: 30 }}>Loading playground…</div>}>
          <Component />
        </Suspense>
      ) : (
        <StaticDiagramPlaceholder title={diagram.title} description={diagram.description} />
      )}
    </section>
  );
}
