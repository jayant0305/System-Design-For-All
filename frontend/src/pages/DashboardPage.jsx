import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getMyTopicProgress, getPracticeStats } from '../api/progress.js';
import { getTopics } from '../api/topics.js';
import { useAuth } from '../hooks/useAuth.jsx';
import './DashboardPage.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: topics } = useQuery({ queryKey: ['topics'], queryFn: getTopics });
  const { data: progress } = useQuery({ queryKey: ['my-progress'], queryFn: getMyTopicProgress });
  const { data: stats } = useQuery({ queryKey: ['practice-stats'], queryFn: getPracticeStats });

  const progressByTopic = Object.fromEntries((progress ?? []).map((p) => [p.topic_id, p]));
  const completed = (progress ?? []).filter((p) => p.status === 'completed').length;

  return (
    <div className="container dash-page">
      <header className="dash-head rise">
        <h1>Hey, {user.display_name} 👋</h1>
        <p>Your system design journey at a glance.</p>
      </header>

      <div className="dash-stats rise rise-1">
        <div className="dash-stat card">
          <b>{completed}<span className="dash-of">/{topics?.length ?? '—'}</span></b>
          <span>topics completed</span>
        </div>
        <div className="dash-stat card">
          <b>{stats?.due_now ?? '—'}</b>
          <span>questions due now</span>
        </div>
        <div className="dash-stat card">
          <b>{stats?.reviewed ?? '—'}<span className="dash-of">/{stats?.total_questions ?? '—'}</span></b>
          <span>questions reviewed</span>
        </div>
      </div>

      {stats?.due_now > 0 && (
        <Link to="/practice" className="dash-cta card rise rise-2">
          <span>🔥 {stats.due_now} questions are ready for review</span>
          <span className="btn btn-gradient btn-sm">Practice now</span>
        </Link>
      )}

      <h2 className="dash-section-title rise rise-2">Topics</h2>
      <div className="dash-topics rise rise-3">
        {topics?.map((t) => {
          const p = progressByTopic[t.id];
          const status = p?.status ?? 'not_started';
          return (
            <Link key={t.slug} to={`/topics/${t.slug}`} className="dash-topic card"
              style={{ '--topic-accent': t.accent_color }}>
              <span className={`dash-status dash-${status}`} />
              <span className="dash-topic-title">{t.title}</span>
              <span className="dash-topic-meta">
                {status === 'completed' ? 'Completed ✓' : status === 'in_progress' ? 'In progress' : 'Not started'}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
