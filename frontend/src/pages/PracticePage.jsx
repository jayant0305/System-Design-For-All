import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Markdown from 'react-markdown';
import { Link, useParams } from 'react-router-dom';
import { getDueQuestions, getPracticeStats, reviewQuestion } from '../api/progress.js';
import { getTopics } from '../api/topics.js';
import { useAuth } from '../hooks/useAuth.jsx';
import './PracticePage.css';

const QUALITY_BUTTONS = [
  { q: 'again', label: 'Again', hint: '<10m', color: 'var(--red)' },
  { q: 'hard', label: 'Hard', hint: 'soon', color: 'var(--amber)' },
  { q: 'good', label: 'Good', hint: 'later', color: 'var(--sky)' },
  { q: 'easy', label: 'Easy', hint: 'much later', color: 'var(--green)' },
];

function FlashcardSession({ topicSlug }) {
  const queryClient = useQueryClient();
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);

  const { data: queue, isLoading } = useQuery({
    queryKey: ['due', topicSlug ?? 'all'],
    queryFn: () => getDueQuestions(topicSlug, 20),
    staleTime: 0,
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, quality }) => reviewQuestion(id, quality),
    onSuccess: () => {
      setDone((d) => d + 1);
      setRevealed(false);
      queryClient.invalidateQueries({ queryKey: ['due'] });
      queryClient.invalidateQueries({ queryKey: ['practice-stats'] });
    },
  });

  if (isLoading) return <p className="dim">Loading your queue…</p>;
  if (!queue?.length) {
    return (
      <div className="practice-done card">
        <div style={{ fontSize: 40 }}>🎉</div>
        <h2>All caught up</h2>
        <p>Nothing due right now{done > 0 ? ` — you reviewed ${done} card${done > 1 ? 's' : ''} this session` : ''}. Come back later; the algorithm knows when.</p>
        <Link to="/topics" className="btn btn-ghost btn-sm">Back to topics</Link>
      </div>
    );
  }

  const card = queue[0];

  return (
    <div className="flash-wrap">
      <div className="flash-meta">
        <span>{queue.length} in queue</span>
        <span>{done} reviewed this session</span>
      </div>
      <div className="flashcard card" key={card.id}>
        <div className="flash-q prose"><Markdown>{card.question_markdown}</Markdown></div>
        {revealed ? (
          <>
            <div className="flash-divider" />
            <div className="flash-a prose"><Markdown>{card.answer_markdown}</Markdown></div>
            <div className="flash-buttons">
              {QUALITY_BUTTONS.map((b) => (
                <button
                  key={b.q}
                  className="flash-quality"
                  style={{ '--q-color': b.color }}
                  disabled={reviewMut.isPending}
                  onClick={() => reviewMut.mutate({ id: card.id, quality: b.q })}
                >
                  <b>{b.label}</b>
                  <span>{b.hint}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <button className="btn btn-gradient flash-reveal" onClick={() => setRevealed(true)}>
            Show answer
          </button>
        )}
      </div>
    </div>
  );
}

export default function PracticePage() {
  const { slug } = useParams();
  const { user, loading } = useAuth();
  const { data: topics } = useQuery({ queryKey: ['topics'], queryFn: getTopics });
  const { data: stats } = useQuery({
    queryKey: ['practice-stats'],
    queryFn: getPracticeStats,
    enabled: !!user,
  });

  if (loading) return null;

  return (
    <div className="container practice-page">
      <header className="practice-head rise">
        <h1>Practice</h1>
        <p>
          Anki-style spaced repetition over every interview question.
          {stats && <> <b>{stats.due_now}</b> due now · <b>{stats.reviewed}</b>/{stats.total_questions} ever reviewed.</>}
        </p>
      </header>

      {!user ? (
        <div className="practice-gate card rise rise-1">
          <div style={{ fontSize: 36 }}>🧠</div>
          <h2>Log in to practice</h2>
          <p>
            Flashcards use spaced repetition — your ratings decide when each question returns.
            That needs an account (free). You can still browse every question on each topic page
            without one.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <Link to="/register" className="btn btn-gradient">Create free account</Link>
            <Link to="/login" className="btn btn-ghost">Log in</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="practice-filter rise rise-1">
            <Link to="/practice" className={`pill-link ${!slug ? 'active' : ''}`}>All topics</Link>
            {topics?.map((t) => (
              <Link key={t.slug} to={`/practice/${t.slug}`}
                className={`pill-link ${slug === t.slug ? 'active' : ''}`}
                style={{ '--topic-accent': t.accent_color }}>
                {t.title}
              </Link>
            ))}
          </div>
          <FlashcardSession topicSlug={slug} key={slug ?? 'all'} />
        </>
      )}
    </div>
  );
}
