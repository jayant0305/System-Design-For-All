# SystemCraft — Frontend

The **React** single-page app: the landing page, topic reader, the four interactive playgrounds, and the spaced-repetition practice UI.

- **Stack:** React 18 · Vite · React Router · TanStack Query · plain JavaScript (no TypeScript) · CSS design tokens
- **Talks to:** the FastAPI backend over HTTPS + JSON

---

## Quick start

Requires **Node 18+**.

```bash
npm install
npm run dev        # http://localhost:5173
```

The dev server proxies `/api/*` to `http://localhost:8000`, so run the [backend](../backend/README.md) alongside it. Because the proxy makes API calls same-origin in dev, there's no CORS or cross-site-cookie setup needed locally.

### Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

---

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | *(unset → `/api`)* | Base URL of the backend. Unset in dev (uses the Vite proxy); set to the deployed backend URL in production. |

Vite bakes env vars in **at build time** — changing this in production requires a redeploy.

---

## Project structure

```
frontend/src/
├── main.jsx                 # Entry: mounts React, providers, global styles
├── App.jsx                  # Route table
├── api/
│   ├── client.js            # fetch wrapper + 401 silent-refresh interceptor
│   └── auth.js topics.js progress.js
├── hooks/
│   ├── useAuth.jsx          # Auth context: user, login/logout, session resume
│   └── useTheme.js          # Dark/light toggle (persisted)
├── components/
│   ├── layout/AppShell.jsx  # Header, nav, footer, scroll effects
│   ├── content/             # Markdown, tables, callouts, glossary renderers
│   └── diagrams/            # Interactive playground framework
│       ├── registry.js      # component_key → lazy-loaded playground
│       ├── controls/        # Shared primitives (Slider, ButtonGroup, StatBox…)
│       ├── consistent-hashing/  rate-limiting/  key-value-store/  unique-id-generation/
│       └── static/          # Fallback for non-interactive diagrams
├── pages/                   # One component per route
└── styles/                  # theme.css (design tokens) + global.css
```

### Routes

| Path | Page | Auth |
|---|---|---|
| `/` | Landing | public |
| `/topics` | Topic grid | public |
| `/topics/:slug` | Topic reader + playground | public |
| `/practice`, `/practice/:slug` | Flashcard practice | public page, login-gated content |
| `/login`, `/register` | Auth | public |
| `/dashboard` | Progress dashboard | **requires login** |

---

## Key patterns

**API client (`api/client.js`).** Every request goes through one `fetch` wrapper that attaches the access token and `credentials: 'include'`. On a `401` it silently calls `/auth/refresh` once, stores the new token, and retries — so an expired access token is invisible to the user.

**Auth (`hooks/useAuth.jsx`).** A React context holds the current user. On load it calls `/auth/refresh` to resume a session from the refresh cookie. The access token lives **in memory only** (never `localStorage`), which is what keeps it out of reach of XSS.

**Server state (TanStack Query).** API data is fetched and cached by key (`['topics']`, `['due', slug]`, …) with automatic dedup and background refetch. Mutations invalidate the relevant keys (e.g. submitting a review invalidates the due-questions queue).

**Diagram framework (`components/diagrams/`).** Playgrounds are hand-built SVG rendered as React JSX — no charting library. A registry maps a `component_key` (stored on each diagram in the DB) to a `React.lazy(...)` component, so each playground is code-split and loaded on demand. All four reuse the shared control primitives in `controls/`.

**Theming (`styles/`).** A refined dark/light theme built entirely on CSS custom properties (design tokens) in `theme.css`. Light and dark are two sets of the same variables, switched by a `data-theme` attribute — so the whole look changes from one file.

---

## Deployment

Frontend deploys to **Vercel** as a static Vite build.

1. New Vercel project → **Root Directory** = `frontend`. Vercel auto-detects Vite (build `vite build`, output `dist`).
2. Set `VITE_API_BASE_URL` to your deployed backend URL.
3. `vercel.json` rewrites all paths to `index.html` so client-side routes (e.g. `/topics/cache`) don't 404 on refresh.

After changing `VITE_API_BASE_URL`, redeploy — the value is compiled into the build.
