import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { Link, useParams } from 'react-router-dom';
import { getTopic, getTopicQuestions } from '../api/topics.js';
import { SectionBlock, GlossaryList } from '../components/content/ContentBlocks.jsx';
import DiagramFrame from '../components/diagrams/DiagramFrame.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import './TopicReaderPage.css';

function QABrowse({ questions }) {
  const [open, setOpen] = useState(() => new Set());
  const { user } = useAuth();

  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className="qa-list">
      {questions.map((q, i) => (
        <div key={q.id} className={`qa-item ${open.has(q.id) ? 'open' : ''}`}>
          <button className="qa-question" onClick={() => toggle(q.id)}>
            <span className="qa-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="qa-text">{q.question_markdown}</span>
            <span className={`qa-chip qa-${q.difficulty}`}>{q.difficulty}</span>
            <span className="qa-caret">{open.has(q.id) ? '−' : '+'}</span>
          </button>
          {open.has(q.id) && (
            <div className="qa-answer prose">
              <Markdown>{q.answer_markdown}</Markdown>
            </div>
          )}
        </div>
      ))}
      {!user && (
        <div className="qa-nudge">
          Want these to come back right before you forget them?{' '}
          <Link to="/register">Create a free account</Link> and practice with spaced repetition.
        </div>
      )}
    </div>
  );
}

export default function TopicReaderPage() {
  const { slug } = useParams();
  const { data: topic, isLoading } = useQuery({ queryKey: ['topic', slug], queryFn: () => getTopic(slug) });
  const { data: questions } = useQuery({
    queryKey: ['questions', slug],
    queryFn: () => getTopicQuestions(slug),
  });

  // Reading progress across the article body, drives the TOC rail fill.
  // Written straight to the DOM (no setState) so scrolling never triggers a
  // React re-render — that's what was causing the jank: the old version read
  // layout + setState on every native scroll tick, unthrottled.
  const bodyRef = useRef(null);
  const fillRef = useRef(null);
  useEffect(() => {
    if (!topic) return undefined;
    let ticking = false;
    let lastPct = -1;

    const measure = () => {
      ticking = false;
      const body = bodyRef.current;
      const fill = fillRef.current;
      if (!body || !fill) return;
      const rect = body.getBoundingClientRect();
      const total = Math.max(rect.height - window.innerHeight, 1);
      const read = Math.min(Math.max(-rect.top, 0), total);
      const pct = Math.round((read / total) * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        fill.style.height = `${pct}%`;
      }
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [topic]);

  if (isLoading) return <div className="container reader-loading">Loading…</div>;
  if (!topic) return <div className="container reader-loading">Topic not found.</div>;

  const interactiveDiagrams = topic.diagrams.filter((d) => d.is_interactive);
  const staticDiagrams = topic.diagrams.filter((d) => !d.is_interactive);

  return (
    <div className="reader" style={{ '--topic-accent': topic.accent_color }}>
      <header className="reader-hero">
        <div className="container">
          <div className="reader-crumbs">
            <Link to="/topics">Topics</Link> <span>/</span> {topic.title}
          </div>
          <div className="reader-title-row">
            <h1>{topic.title}</h1>
            <span className="pill">{topic.chapter_tag}</span>
          </div>
          <p className="reader-summary">{topic.summary}</p>
        </div>
      </header>

      <div className="container reader-layout">
        <aside className="reader-toc">
          <div className="toc-label">On this page</div>
          <nav>
            <span className="toc-progress" aria-hidden="true">
              <span ref={fillRef} className="toc-progress-fill" />
            </span>
            {topic.sections.map((s) => (
              s.heading && (
                <a key={s.id} href={`#section-${s.id}`}>{s.heading}</a>
              )
            ))}
            {interactiveDiagrams.length > 0 && <a href="#playground" className="toc-play">⚡ Playground</a>}
            {topic.glossary.length > 0 && <a href="#glossary">Glossary</a>}
            {questions?.length > 0 && <a href="#questions">Interview Q&A</a>}
          </nav>
          {questions?.length > 0 && (
            <Link to={`/practice/${slug}`} className="btn btn-accent btn-sm toc-practice">
              Practice {questions.length} questions
            </Link>
          )}
        </aside>

        <article className="reader-body" ref={bodyRef}>
          {topic.sections
            .filter((s) => s.type !== 'summary')
            .map((section) => <SectionBlock key={section.id} section={section} />)}

          {interactiveDiagrams.length > 0 && (
            <div id="playground">
              {interactiveDiagrams.map((d) => <DiagramFrame key={d.id} diagram={d} />)}
            </div>
          )}

          {staticDiagrams.map((d) => <DiagramFrame key={d.id} diagram={d} />)}

          {topic.sections
            .filter((s) => s.type === 'summary')
            .map((section) => <SectionBlock key={section.id} section={section} />)}

          {topic.glossary.length > 0 && (
            <section className="content-section" id="glossary">
              <h2 className="section-heading"><span className="section-heading-bar" />Glossary</h2>
              <GlossaryList terms={topic.glossary} />
            </section>
          )}

          {questions?.length > 0 && (
            <section className="content-section" id="questions">
              <h2 className="section-heading"><span className="section-heading-bar" />Interview Q&A</h2>
              <p className="qa-sub">SDE-2 level. Click a question to reveal the answer — no login needed.</p>
              <QABrowse questions={questions} />
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
