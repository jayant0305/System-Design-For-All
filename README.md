# SystemCraft

**An interactive learning platform for system design.** Don't just *read* system design — *play* with it.

Built chapter-by-chapter from Alex Xu's *System Design Interview* (Vol. 1), SystemCraft turns core concepts into **interactive playgrounds**, backs them with concept explanations and comparison tables, and lets you drill interview questions with **spaced-repetition flashcards**.

🔗 **Live demo:** https://system-design-for-all.vercel.app

---

## What's inside

**Four interactive playgrounds** (hand-built SVG, no charting libraries):

| Playground | What you can do |
|---|---|
| **Consistent Hashing** | Add/remove servers on a live hash ring and watch how few keys move vs. naive modulo hashing |
| **Rate Limiting** | Reproduce the Fixed Window "boundary problem" and watch Token Bucket absorb bursts |
| **Key-Value Store** | Tune replication and quorum (N/W/R), kill nodes, and watch reads/writes pass or fail |
| **Unique ID Generation** | Decode a Snowflake ID's bit layout and generate collision-free IDs across simulated machines |

Every topic also has plain-English concept sections, comparison tables, a glossary, and **10 SDE-2-level interview questions** you can practice as Anki-style flashcards (SM-2 scheduling).

---

## Architecture at a glance

```
┌────────────┐   HTTPS + JSON    ┌──────────────┐    SQL/SSL   ┌────────────┐
│  React SPA │ ────────────────► │ FastAPI API  │ ───────────► │ PostgreSQL │
│  (Vite)    │ ◄──────────────── │ (Python)     │ ◄─────────── │  (Neon)    │
└────────────┘  Bearer token +   └──────────────┘              └────────────┘
                 refresh cookie
```

- **Backend** — Python · FastAPI · SQLAlchemy · Pydantic · PostgreSQL. JWT auth with rotating refresh tokens, public-read content API, server-side spaced-repetition scheduling. → [`backend/README.md`](backend/README.md)
- **Frontend** — React (Vite, plain JavaScript) · React Router · TanStack Query. Hand-built SVG playgrounds on a shared control-component framework, refined dark/light theme. → [`frontend/README.md`](frontend/README.md)

---

## Quick start

You need **Python 3.11+** and **Node 18+**. No database setup required for local dev — the backend falls back to a local SQLite file.

**1. Backend** (from `backend/`):

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload      # API on http://localhost:8000  (docs at /docs)
python -m app.scripts.seed_content # load the 5 topics into the database
```

**2. Frontend** (from `frontend/`, in a second terminal):

```bash
npm install
npm run dev                        # app on http://localhost:5173
```

Open http://localhost:5173. The Vite dev server proxies `/api/*` to the backend, so no CORS setup is needed locally.

---

## Project structure

```
.
├── backend/     FastAPI app, ORM models, auth, content seed pipeline
├── frontend/    React single-page app (Vite)
├── docs/        Documentation (see index below)
├── README.md    You are here
└── PLAN.md      Original build plan
```

## Documentation

| Doc | For |
|---|---|
| [backend/README.md](backend/README.md) | Backend setup, **full API reference**, database schema, deployment |
| [frontend/README.md](frontend/README.md) | Frontend setup, structure, key patterns, deployment |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | How to *use* the app — accounts, playgrounds, practice mode |
| [docs/ENGINEERING_GUIDE.md](docs/ENGINEERING_GUIDE.md) | Deep architecture walkthrough + how the whole system fits together |

---

## Deployment

Two Vercel projects from this one repo, plus a managed Postgres database:

- **Frontend** → Vercel (static Vite build), root directory `frontend/`
- **Backend** → Vercel (Python serverless function), root directory `backend/`
- **Database** → Neon (managed PostgreSQL)

See [backend/README.md](backend/README.md#deployment) and [frontend/README.md](frontend/README.md#deployment) for the step-by-step, including the environment variables each side needs.

---

## Tech stack

**Backend:** FastAPI · SQLAlchemy 2.0 · Pydantic v2 · PostgreSQL · Argon2 · PyJWT · Uvicorn
**Frontend:** React 18 · Vite · React Router · TanStack Query · plain CSS (design tokens)
**Infra:** Vercel (frontend + serverless backend) · Neon (Postgres)
