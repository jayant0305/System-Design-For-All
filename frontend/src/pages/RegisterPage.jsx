import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import './AuthPages.css';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await register(email, password, name);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card card rise" onSubmit={submit}>
        <h1>Start learning</h1>
        <p className="auth-sub">Free account — track progress and practice with spaced repetition.</p>
        {error && <div className="auth-error">{error}</div>}
        <div className="auth-field">
          <label htmlFor="name">Display name</label>
          <input id="name" className="input" value={name}
            onChange={(e) => setName(e.target.value)} autoComplete="nickname" placeholder="e.g. Jayant" />
        </div>
        <div className="auth-field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" value={email}
            onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </div>
        <div className="auth-field">
          <label htmlFor="password">Password</label>
          <input id="password" className="input" type="password" value={password} minLength={8}
            onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password"
            placeholder="8+ characters" />
        </div>
        <button className="btn btn-gradient auth-submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">
          Already have one? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
