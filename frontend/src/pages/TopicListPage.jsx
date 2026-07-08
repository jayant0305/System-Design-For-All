import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getTopics } from '../api/topics.js';
import './TopicListPage.css';

export default function TopicListPage() {
  const { data: topics, isLoading, error } = useQuery({ queryKey: ['topics'], queryFn: getTopics });

  return (
    <div className="container topic-list-page">
      <header className="topic-list-head rise">
        <h1>Topics</h1>
        <p>Chapter by chapter through Alex Xu's <i>System Design Interview</i> — topics with a ⚡ have live playgrounds.</p>
      </header>

      {isLoading && <p className="dim">Loading topics…</p>}
      {error && <p className="dim">Couldn't load topics — is the API running?</p>}

      <div className="topic-grid">
        {topics?.map((t, i) => (
          <Link
            key={t.slug}
            to={`/topics/${t.slug}`}
            className="topic-card card reveal"
            style={{ '--topic-accent': t.accent_color, '--reveal-delay': `${(i % 3) * 0.08}s` }}
          >
            <div className="topic-card-top">
              <span className="pill">{t.chapter_tag}</span>
              {t.has_playground && <span className="topic-play-badge">⚡ playground</span>}
            </div>
            <h2>{t.title}</h2>
            <p>{t.summary}</p>
            <div className="topic-card-foot">
              <span>{t.question_count} interview questions</span>
              <span className="topic-arrow">→</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
