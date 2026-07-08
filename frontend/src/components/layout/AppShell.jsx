import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useTheme } from '../../hooks/useTheme.js';
import './AppShell.css';

function Logo() {
  return (
    <Link to="/" className="logo">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r="10.5" fill="none" stroke="var(--text-faint)" strokeWidth="1.8" />
        <circle cx="13" cy="2.5" r="2.6" fill="var(--accent)" />
        <circle cx="22.6" cy="17.5" r="2.2" fill="var(--text-muted)" />
        <circle cx="3.4" cy="17.5" r="2.2" fill="var(--text-muted)" />
      </svg>
      <span>System<b className="logo-craft">Craft</b></span>
    </Link>
  );
}

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4.1" />
      <path d="M12 2.8v2M12 19.2v2M21.2 12h-2M4.8 12h-2M18.5 5.5 17 7M7 17l-1.5 1.5M18.5 18.5 17 17M7 7 5.5 5.5" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.4 14.1A8.3 8.3 0 0 1 9.9 3.6a8.3 8.3 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="theme-toggle" onClick={toggle} aria-label="Toggle color theme" title="Toggle theme">
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/* Scroll-reveal engine: observes every `.reveal` element (including ones added
   later by async data) and flips it to `.in-view` the first time it enters the
   viewport. Also elevates the sticky header once the page is scrolled. */
function useScrollFX() {
  const { pathname } = useLocation();

  useEffect(() => {
    // no IntersectionObserver -> never leave content hidden
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in-view'));
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in-view');
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -8% 0px' },
    );

    const scan = () =>
      document.querySelectorAll('.reveal:not(.in-view)').forEach((el) => io.observe(el));

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    const header = document.querySelector('.shell-header');
    if (!header) return undefined;
    let ticking = false;
    let scrolled = null; // cache last applied state to skip no-op class writes
    const apply = () => {
      ticking = false;
      const next = window.scrollY > 8;
      if (next !== scrolled) {
        scrolled = next;
        header.classList.toggle('scrolled', next);
      }
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  useScrollFX();

  return (
    <>
      <header className="shell-header">
        <div className="container shell-header-inner">
          <Logo />
          <nav className="shell-nav">
            <NavLink to="/topics">Topics</NavLink>
            <NavLink to="/practice">Practice</NavLink>
            {user && <NavLink to="/dashboard">Dashboard</NavLink>}
          </nav>
          <div className="shell-actions">
            <ThemeToggle />
            {user ? (
              <>
                <span className="shell-user">{user.display_name}</span>
                <button className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Start learning</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="shell-main">{children}</main>

      <footer className="shell-footer">
        <div className="container">
          <span>SystemCraft — built from Alex Xu's <i>System Design Interview</i>, one playground at a time.</span>
        </div>
      </footer>
    </>
  );
}
