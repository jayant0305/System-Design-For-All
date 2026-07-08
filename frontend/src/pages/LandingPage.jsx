import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTopics } from '../api/topics.js';
import RingSvg from '../components/diagrams/consistent-hashing/RingSvg.jsx';
import { buildRing } from '../components/diagrams/consistent-hashing/useConsistentHashing.js';
import './LandingPage.css';

// self-playing mini ring: servers join and leave on a timer
function HeroRing() {
  const [count, setCount] = useState(4);
  useEffect(() => {
    const id = setInterval(() => {
      setCount((c) => (c >= 7 ? 3 : c + 1));
    }, 2200);
    return () => clearInterval(id);
  }, []);

  const servers = useMemo(() => Array.from({ length: count }, (_, i) => `s${i + 1}`), [count]);
  const points = useMemo(() => buildRing(servers, 46), [servers]);
  const keys = useMemo(() => Array.from({ length: 14 }, (_, i) => `demo_key_${i}`), []);

  return (
    <div className="hero-ring card">
      <div className="hero-ring-head">
        <span className="hero-ring-title">consistent-hashing.play</span>
        <span className="hero-ring-live"><span className="live-dot" /> live</span>
      </div>
      <RingSvg servers={servers} points={points} sampleKeys={keys} compact />
      <div className="hero-ring-caption">
        {count} servers on the ring — keys re-home automatically
      </div>
    </div>
  );
}

// eases a number from 0 to its real value the first time it appears
function CountUp({ value }) {
  const [n, setN] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (typeof value !== 'number' || started.current) return;
    started.current = true;
    const duration = 1000;
    let start;
    let raf;
    const step = (t) => {
      if (start === undefined) start = t;
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <b>{typeof value === 'number' ? n : '…'}</b>;
}

const FEATURES = [
  {
    emoji: '📖',
    title: 'Read it',
    body: 'Every topic distilled from Alex Xu’s book into tables, trade-offs, and real-world stories — Facebook’s memcache, Cloudflare’s limiter, DynamoDB’s ring.',
  },
  {
    emoji: '🎛️',
    title: 'Play with it',
    body: 'Interactive playgrounds, not static diagrams. Add servers to a hash ring. Fire bursts at a rate limiter. Break quorum on a key-value store. See what happens.',
  },
  {
    emoji: '🧠',
    title: 'Practice it',
    body: '10 SDE-2-level interview questions per topic, drilled as spaced-repetition flashcards that resurface exactly when you’re about to forget them.',
  },
];

export default function LandingPage() {
  const { data: topics } = useQuery({ queryKey: ['topics'], queryFn: getTopics });

  return (
    <div className="landing">
      <section className="hero container">
        <div className="hero-copy">
          <span className="pill rise">⚡ interactive system design</span>
          <h1 className="rise rise-1">
            Don't just <em>read</em> system design.
            <br />
            <span className="hero-accent">Play with it.</span>
          </h1>
          <p className="hero-sub rise rise-2">
            Hash rings you can rebalance. Rate limiters you can flood. Interview questions that
            come back right before you forget them. Built from Alex Xu's book — rebuilt as
            something you can touch.
          </p>
          <div className="hero-ctas rise rise-3">
            <Link to="/topics" className="btn btn-primary">Explore topics</Link>
            <Link to="/topics/consistent-hashing" className="btn btn-ghost">Try a playground →</Link>
          </div>
          <div className="hero-stats rise rise-3">
            <div><CountUp value={topics?.length} /><span>topics</span></div>
            <div><CountUp value={topics?.filter((t) => t.has_playground).length} /><span>playgrounds</span></div>
            <div><CountUp value={topics?.reduce((n, t) => n + t.question_count, 0)} /><span>interview Qs</span></div>
          </div>
        </div>
        <HeroRing />
      </section>

      <section className="features container">
        {FEATURES.map((f, i) => (
          <div key={f.title} className="feature card reveal" style={{ '--reveal-delay': `${i * 0.13}s` }}>
            <div className="feature-emoji">{f.emoji}</div>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        ))}
      </section>

      {topics && (
        <section className="landing-topics container">
          <div className="landing-topics-head reveal">
            <h2>Start anywhere</h2>
            <Link to="/topics" className="see-all">See all topics →</Link>
          </div>
          <div className="landing-topic-grid">
            {topics.slice(0, 6).map((t, i) => (
              <Link key={t.slug} to={`/topics/${t.slug}`} className="mini-topic card reveal"
                style={{ '--topic-accent': t.accent_color, '--reveal-delay': `${(i % 3) * 0.11}s` }}>
                <div className="mini-topic-top">
                  <span className="pill">{t.chapter_tag}</span>
                  {t.has_playground && <span className="mini-play">⚡</span>}
                </div>
                <h3>{t.title}</h3>
                <p>{t.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
