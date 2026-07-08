# System Design Playground

An interactive learning platform for system design concepts, built from my chapter-by-chapter study of Alex Xu's *System Design Interview* (Vol. 1).

Instead of passive reading, core concepts are **interactive playgrounds** you can experiment with:

- **Consistent Hashing** — add/remove servers on a live hash ring and watch how few keys move (vs. naive modulo hashing).
- **Rate Limiting** — see the Fixed Window "boundary problem" happen, and how Token Bucket handles bursts.
- **Key-Value Store** — tune replication factor and quorum (N/W/R) and simulate node failures.
- **Unique ID Generation** — explore the Snowflake ID bit layout and watch multiple nodes generate collision-free, time-ordered IDs concurrently.

Every topic also includes concept explanations, comparison tables, a glossary, and **10 SDE-2-level interview questions** — practicable as spaced-repetition flashcards (SM-2, Anki-style).

## Architecture

- **Backend**: Python · FastAPI · SQLAlchemy · PostgreSQL · Alembic — JWT auth with rotating refresh tokens, public-read content API, server-side spaced-repetition scheduling.
- **Frontend**: React (Vite, JavaScript) · React Router · TanStack Query — hand-built SVG interactive diagrams on a shared control-component framework, dark theme throughout.

```
backend/    FastAPI app, models, content seed pipeline (content/topics/*.json → Postgres)
frontend/   React SPA
PDFs/       original study-guide source material
playground/ original standalone consistent-hashing prototype (pre-platform)
```

## Local development

```bash
# backend (from backend/)
uv sync && uvicorn app.main:app --reload

# frontend (from frontend/)
npm install && npm run dev
```

Requires a local Postgres (see `backend/.env.example`); run `alembic upgrade head` then `python -m app.scripts.seed_content` to load topic content.
