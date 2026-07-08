import Markdown from 'react-markdown';
import './ContentBlocks.css';

const CALLOUT_META = {
  interview_tip: { icon: '💡', label: 'Interview tip', cls: 'callout-tip' },
  real_world: { icon: '🌍', label: 'In the real world', cls: 'callout-world' },
  lrs_connection: { icon: '🔗', label: 'Project connection', cls: 'callout-world' },
  warning: { icon: '⚠️', label: 'Watch out', cls: 'callout-warn' },
};

export function CalloutBox({ kind, body }) {
  const meta = CALLOUT_META[kind] || CALLOUT_META.interview_tip;
  return (
    <aside className={`callout ${meta.cls}`}>
      <div className="callout-label">
        <span>{meta.icon}</span> {meta.label}
      </div>
      <div className="callout-body"><Markdown>{body}</Markdown></div>
    </aside>
  );
}

export function ComparisonTable({ table }) {
  return (
    <div className="ct-wrap">
      <table className="ct">
        <thead>
          <tr>{table.columns.map((c, i) => <th key={i}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className={j === 0 ? 'ct-first' : ''}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProsConsTable({ pros, cons }) {
  return (
    <div className="pc-grid">
      <div className="pc-col pc-pros">
        <div className="pc-head">✓ Pros</div>
        <ul>{pros.map((p, i) => <li key={i}>{p}</li>)}</ul>
      </div>
      <div className="pc-col pc-cons">
        <div className="pc-head">✗ Cons</div>
        <ul>{cons.map((c, i) => <li key={i}>{c}</li>)}</ul>
      </div>
    </div>
  );
}

export function SummaryBox({ heading, body }) {
  return (
    <div className="summary-box">
      <div className="summary-head">🧠 {heading}</div>
      <div className="summary-body prose"><Markdown>{body}</Markdown></div>
    </div>
  );
}

export function GlossaryList({ terms }) {
  return (
    <div className="glossary">
      {terms.map((t) => (
        <div key={t.id} className="glossary-item">
          <dt>{t.term}</dt>
          <dd>{t.definition}</dd>
        </div>
      ))}
    </div>
  );
}

export function SectionBlock({ section }) {
  return (
    <section className="content-section" id={`section-${section.id}`}>
      {section.heading && section.type !== 'summary' && (
        <h2 className="section-heading">
          <span className="section-heading-bar" />
          {section.heading}
        </h2>
      )}

      {section.type === 'summary' ? (
        <SummaryBox heading={section.heading} body={section.body_markdown} />
      ) : (
        <>
          {section.body_markdown && (
            <div className="prose"><Markdown>{section.body_markdown}</Markdown></div>
          )}
          {section.type === 'comparison_table' && section.table_data && (
            <ComparisonTable table={section.table_data} />
          )}
          {section.type === 'pros_cons' && (
            <ProsConsTable pros={section.pros || []} cons={section.cons || []} />
          )}
          {section.callouts?.map((c, i) => (
            <CalloutBox key={i} kind={c.kind} body={c.body} />
          ))}
        </>
      )}
    </section>
  );
}
