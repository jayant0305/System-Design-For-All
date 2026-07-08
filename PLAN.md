# System Design Learning Platform — Implementation Plan

## Context

You've spent many chat sessions working through Alex Xu's *System Design Interview* book with an AI tutor, producing 11 polished PDF study guides (concepts, comparison tables, interview Q&A, and hand-drawn SVG diagrams) plus one working interactive HTML/JS prototype (`consistent-hashing-playground.html`). You now want to turn this personal study archive into a public, multi-user, interactive learning platform.

**Two explicit goals drive every decision in this plan:**
1. **Recruiter attraction (LinkedIn showcase)**: this project will be posted on LinkedIn to attract recruiters from product-based companies (you're targeting SDE-2 roles, 30+ LPA). That means the platform must *demo well in the first 30 seconds* — a live URL that loads fast, a striking landing page, and the interactive playgrounds front-and-center (they're the differentiator no static blog has). The project itself is also proof of the system design skills it teaches: JWT auth with refresh rotation, spaced-repetition scheduling, a Postgres data model, a reusable component framework — call this out in the README and the LinkedIn post.
2. **Genuine learning value for users**: other engineers should actually learn from it — anonymous visitors can read every topic and try every playground without an account (zero-friction sharing from a LinkedIn post), and creating an account adds progress tracking + flashcard practice.

Verified source material (all on disk under `/Users/jb/Desktop/System Design Website/`):
- `PDFs/` — 11 topic guides: Cache, CDN, Stateless Web Tier, Data Centers, Message Queue, Scaling, Rate Limiting (+ merged/diagram variants), Consistent Hashing, Key-Value Store, Unique ID Generation. Each follows a fixed template: dark cover → concept explanation → comparison tables → "map to my project" callouts → glossary → **10 interview Q&A** → summary. Each has **3 diagrams** (high-level / low-level / distributed; Rate Limiting has a 4th "race condition" diagram). Existing per-topic colors: Cache=blue, CDN=sky, Stateless=indigo, Data Centers=teal, Message Queue=amber, Scaling=blue, Rate Limiting=red. New colors assigned: **Consistent Hashing=purple, Key-Value Store=emerald, Unique ID Generation=orange**.
- `System_Design_Study_Progress_Handoff.md` — documents the exact visual template above.
- `playground/consistent-hashing-playground.html` + `consistent-hashing.js` — a fully working dark-themed interactive diagram (hash ring, sliders for virtual nodes/keys, add/remove server, and a "consistent vs naive modulo" live simulation). This is the direct template for the platform's design system and its interactive-diagram framework.

Confirmed decisions:
- **Backend**: Python + FastAPI + SQLAlchemy + Postgres (async-friendly, no need for Django's admin/CMS weight).
- **Frontend**: Vite + React + **JavaScript** (JSX, no TypeScript) SPA (not Next.js, since the backend is a separate Python API) + React Router + TanStack Query.
- **Multi-user**: accounts, auth, progress tracking, spaced-repetition interview-question practice — a real product, not a static blog. Public content stays readable without login (low-friction funnel); auth gates only progress/practice personalization.
- **Diagrams**: genuinely interactive (zoom/click/simulate), built as a reusable React/SVG framework. **4 topics get full interactivity at launch: Consistent Hashing, Rate Limiting, Key-Value Store, and Unique ID Generation**; the other 7 launch as clean, freshly-redrawn dark-theme static SVGs and get upgraded incrementally.
- **Content pipeline**: manual/AI-assisted re-authoring of the 11 PDFs into structured JSON (not programmatic PDF parsing — not worth the engineering cost for a one-time 11-document migration).
- **Deployment**: build and verify locally first, but deployment is *not optional* for this project — a live, shareable URL is the whole point of the LinkedIn goal (Railway+Vercel is the standing recommendation; an always-on tier matters so the demo link never cold-starts in front of a recruiter).
- **Showcase polish** (recruiter-facing, added as a first-class phase): a landing page that sells the project in one screen (hero + a live embedded playground teaser + topic grid), Open Graph/meta tags so the LinkedIn link unfurls with a rich preview card, a strong GitHub README (architecture diagram, tech decisions, screenshots/GIF of the playgrounds), and a short demo GIF/video for the LinkedIn post itself.

---

## Data model (Postgres via SQLAlchemy)

**Content**: `topics` (slug, title, chapter_tag, accent_color, summary, order_index, is_published) · `sections` (topic_id, order_index, type: concept/comparison_table/callout/glossary/pros_cons/summary, heading, body_markdown, table_data JSONB, pros/cons JSONB, callout_kind) · `glossary_terms` (topic_id, term, definition) · `diagrams` (topic_id, component_key, title, kind, order_index, description, is_interactive) · `interview_questions` (topic_id, order_index, question_markdown, answer_markdown, difficulty).

**Auth**: `users` (email, hashed_password, display_name, is_superuser) · `refresh_tokens` (user_id, token_hash, expires_at, revoked_at) — only hashes stored, enables revocation.

**Progress/practice**: `topic_progress` (user_id, topic_id, status, sections_read JSONB, last_viewed_at) · `question_practice` (user_id, question_id, last_result, next_review_at, interval_days, ease_factor — simplified SM-2 spaced repetition, Anki-style 4-button quality rating) · `bookmarks` (user_id, topic_id, section_id nullable, note_text nullable).

`table_data`/`pros`/`cons` are JSONB rather than normalized rows — table shapes vary per topic and are never filtered at the DB level, only rendered. Alembic migrations from day one.

---

## Backend structure (FastAPI)

```
backend/
  app/
    main.py            # FastAPI app, CORS, router includes
    config.py          # pydantic Settings (env vars)
    database.py        # engine, SessionLocal, get_db
    models/            # topic.py, question.py, user.py, progress.py
    schemas/           # Pydantic request/response, mirrors models/
    routers/           # auth.py, topics.py, questions.py, progress.py, bookmarks.py
    core/
      security.py      # password hashing (argon2), JWT encode/decode
      deps.py           # get_current_user dependency
      spaced_repetition.py   # pure SM-2-lite function, unit-testable
    scripts/
      seed_content.py  # reads content/topics/*.json -> upserts DB (idempotent, re-runnable)
  alembic/
  content/topics/      # cache.json, rate_limiting.json, consistent_hashing.json, ... (11 total)
  tests/
  pyproject.toml
  Dockerfile
```

**Auth**: JWT access token (~15 min, `Authorization: Bearer` header) + refresh token (~30 days, httpOnly/Secure/SameSite cookie, rotated on use, hash stored in `refresh_tokens` for revocation). Content routes (`/topics`, `/topics/{slug}`, `/topics/{slug}/questions`) are public-read; `/progress/*` and `/bookmarks/*` require auth via `Depends(get_current_user)`.

**API surface**: `GET /topics`, `GET /topics/{slug}`, `GET /topics/{slug}/questions`, `POST /auth/{register,login,refresh,logout}`, `GET/PUT /progress/topics{,/{slug}}`, `GET /progress/questions/due`, `POST /progress/questions/{id}/review`, `GET/POST/DELETE /bookmarks`.

---

## Frontend structure (Vite + React, JavaScript)

```
frontend/src/
  api/            # client.js (401->refresh-retry interceptor), topics.js, auth.js, progress.js
  hooks/          # useAuth, useTopicProgress, useSpacedRepetitionQueue
  pages/          # LandingPage (hero + live playground teaser + topic grid),
                  # TopicListPage, TopicReaderPage, DiagramPage, PracticeModePage,
                  # LoginPage/RegisterPage, ProgressDashboardPage
  components/
    layout/       # AppShell, TopicAccentProvider (sets --topic-accent CSS var per topic)
    content/      # MarkdownBlock, ComparisonTable, CalloutBox, ProsConsTable, GlossaryList, SummaryBox
    diagrams/
      controls/   # Slider, ButtonGroup, StatBox, Legend, CompareBars — extracted from the playground
      registry.js # component_key -> React.lazy(import(...)); falls back to StaticDiagramPlaceholder
      consistent-hashing/   # ConsistentHashingDiagram.jsx, useConsistentHashing.js, hash.js
      rate-limiting/        # RateLimitAlgorithmsDiagram.jsx (Token Bucket vs Fixed Window)
      key-value-store/      # KeyValueStoreDiagram.jsx (partitioning/replication/quorum playground)
      unique-id-generation/ # UniqueIdGenerationDiagram.jsx (Snowflake bit-layout + multi-node ID playground)
      static/       # StaticDiagramPlaceholder.jsx (styled fallback, same card chrome)
    practice/     # Flashcard, QuizProgressBar, DifficultyButtons (Again/Hard/Good/Easy)
  styles/theme.css   # :root vars ported verbatim from the playground (--bg #0f172a, --panel, --accent #38bdf8, --green/red/amber/purple)
```

All components are plain `.jsx`/`.js` — no TypeScript, no `tsconfig.json`, no type-mirroring layer for backend schemas. Use `propTypes` (optional) or JSDoc comments on shared control components (`Slider`, `ButtonGroup`, etc.) only where a prop shape is genuinely non-obvious — most don't need it.

Routes: `/` (landing — the recruiter's first impression), `/topics` (topic list), `/topics/:slug`, `/topics/:slug/diagrams/:diagramKey`, `/practice(/:slug)`, `/dashboard`, `/login`, `/register`.

**Diagram framework philosophy**: keep the playground's actual technique (hand-built SVG, re-rendered on state change) rather than adopting a generic library like react-flow/d3 — it already works, has zero dependencies, and fits shapes (a hash ring, a token-bucket fill level, a Snowflake ID's bit fields) that don't map onto a generic node-graph model. The only change from the original: render SVG as JSX (`.map()` over state arrays) instead of `innerHTML` string concatenation, so React's reconciliation and refs work normally. `hash32()` and the `ConsistentHashing` class port over near-verbatim (as plain JS, no type annotations) from `playground/consistent-hashing.js`.

**The 4 launch playgrounds**:
1. **Consistent Hashing** — direct port of the existing playground (ring, virtual nodes, add/remove server, consistent-vs-modulo simulation).
2. **Rate Limiting** — Token Bucket vs Fixed Window "boundary problem," reusing `CompareBars` for the before/after comparison.
3. **Key-Value Store** — partitioning/replication playground: place N replicas per key around a hash ring (reuses the ring-rendering primitives from #1), let the user tune replication factor and simulate a node failure/quorum read (N/W/R sliders), showing which replicas serve a read/write.
4. **Unique ID Generation** — Snowflake-style ID playground: interactive bit-layout diagram (timestamp/machine-id/sequence fields) plus a multi-node simulation showing concurrent ID generation staying collision-free and roughly time-ordered across nodes.

(3) and (4) are new diagram *types*, not reuses of the ring — but they reuse the shared `controls/` primitives (`Slider`, `StatBox`, `Legend`, `CompareBars`) built for (1) and (2), which is the actual point of building the framework before adding more topics.

---

## Interview Q&A practice mode

Two tiers over the same `interview_questions`/`question_practice` tables:
1. **Flashcard/spaced-repetition** (auth required): `GET /progress/questions/due` returns due/never-seen questions; `Flashcard` shows question → reveal answer → 4 quality buttons → `POST .../review` runs SM-2-lite server-side and returns `next_review_at`. `ProgressDashboardPage` shows questions-due, streak, % of 110 questions reviewed.
2. **Browse/quiz mode** (no login needed): paginated reveal-on-click list per topic, matching the PDF's Q&A visual style — keeps the platform low-friction for first-time visitors, with a "sign in to track progress" nudge after a few reveals.

---

## Phased build order

Thin vertical slice first (one deployable path end-to-end), then scale out. **4 diagrams** get full interactivity at launch (Consistent Hashing, Rate Limiting, Key-Value Store, Unique ID Generation); the other 7 topics launch as freshly-redrawn static dark-theme SVGs (`is_interactive=false` drives the fallback automatically — upgrading later is additive, no migration).

- **Phase 0 — Content migration (Cache, Rate Limiting, Consistent Hashing, Key-Value Store, Unique ID Generation)**: re-author these 5 PDFs into `content/topics/*.json`, reviewed against the source PDFs for accuracy (all sections, callouts, glossary, full 10 Q&A). Cache is included as a simple first pass to prove the pipeline; the other 4 are exactly the topics getting interactive playgrounds, so their content is needed early regardless. No code dependency — can start immediately, in parallel with Phase 1.
- **Phase 1 — Backend skeleton + auth**: full schema via Alembic (build it all now, even with only 5 topics of content), working `/auth/*`, `seed_content.py` run against the phase-0 JSON, `GET /topics(/{slug})`. Milestone: register/login and fetch real seeded topic JSON locally.
- **Phase 2 — Frontend skeleton + reader**: Vite+React (JS) scaffold, theme.css from the playground, `TopicListPage`/`TopicReaderPage` with all content components, diagrams as static placeholder stubs, auth pages wired to Phase 1. Milestone: a real user can register, browse, and read all 5 seeded topics correctly styled.
- **Phase 3 — Port the Consistent Hashing interactive diagram**: build the first-pass shared controls (`Slider`/`ButtonGroup`/`StatBox`/`Legend`/`CompareBars`), port `hash.js`/`useConsistentHashing.js`/`ConsistentHashingDiagram.jsx` (JSX SVG, not innerHTML), wire into `registry.js`. Milestone: behavior-equivalent port of the original standalone HTML, running inside the app at `/topics/consistent-hashing`.
- **Phase 4 — Framework hardening + Rate Limiting diagram**: revisit control component APIs now that there's a second real consumer; build the Token-Bucket-vs-Fixed-Window comparison diagram reusing `CompareBars`. Milestone: 2 interactive diagrams sharing 100% of their control components.
- **Phase 5 — Key-Value Store + Unique ID Generation playgrounds**: build the two new diagram types (partitioning/replication/quorum ring-reuse for Key-Value Store; Snowflake bit-layout + multi-node simulation for Unique ID Generation), each composed from the now-hardened shared controls. Milestone: all 4 launch playgrounds live, confirming the framework generalizes beyond ring-shaped diagrams.
- **Phase 6 — Remaining content migration**: re-author the other 6 topics (CDN, Stateless Web Tier, Data Centers, Message Queue, Scaling — Cache already done in Phase 0) into JSON; author `diagrams` metadata for all remaining diagram sets with `is_interactive=false`, backed by freshly-redrawn dark-theme static SVGs. Milestone: all 11 topics live and readable end-to-end.
- **Phase 7 — Practice mode**: `spaced_repetition.py` with unit tests (first review, "again" lapse, "easy" acceleration), `/progress/questions/due` + `/review` routes, `PracticeModePage`/`Flashcard`/`DifficultyButtons`, `ProgressDashboardPage`, and the anonymous browse-mode Q&A view. Milestone: full 110-question flashcard practice works and persists; anonymous users can still browse Q&A.
- **Phase 8 — Deploy**: Railway (always-on hobby tier — no cold starts on the demo link) for FastAPI+Postgres, Vercel for the static frontend build, `VITE_API_BASE_URL`/CORS wired between them, Alembic migration as a pre-start deploy hook. Milestone: a public URL a recruiter can open cold and reach an interactive playground within two clicks.
- **Phase 9 — Showcase polish + LinkedIn launch**: recruiter-facing finish work —
  - **Landing page** (`/`): hero section stating what the platform is and that you built it end-to-end, an embedded live playground teaser (the consistent-hashing ring is the eye-catcher), topic grid below.
  - **Open Graph / meta tags**: og:title, og:description, og:image (a branded screenshot of the ring playground) so the LinkedIn post unfurls as a rich card instead of a bare link.
  - **GitHub README**: architecture diagram (FastAPI + Postgres + React SPA), key engineering decisions written as short ADR-style notes (JWT refresh rotation, SM-2 scheduling, JSONB content model, the diagram framework), screenshots/GIFs, local-setup instructions. Recruiters and hiring engineers *will* click through to the repo — the README is part of the demo.
  - **Demo GIF/video** (~30s screen recording: add a server to the ring → watch keys reassign → run the modulo-vs-consistent simulation) for the LinkedIn post.
  - **LinkedIn post draft**: hook (the problem: system design prep is passive reading) → what you built (interactive playgrounds, spaced repetition) → what it demonstrates (the same concepts implemented for real: auth, caching-friendly APIs, data modeling) → live link + repo link.
  - Milestone: post published with rich preview, live demo link, and repo link all working.

---

## Verification

- **Backend**: `pytest` covering auth flow (register/login/refresh/logout, token rotation/revocation), topic/question read routes against seeded content, and `spaced_repetition.py`'s SM-2 edge cases in isolation.
- **Content accuracy**: after each phase's re-authoring, spot-check the rendered `TopicReaderPage` side-by-side against the source PDF for that topic (all sections present, all 10 Q&A present, tables/callouts render correctly).
- **Interactive diagrams**: after porting Consistent Hashing (Phase 3), diff its behavior directly against the original `playground/consistent-hashing-playground.html` opened in a browser — same slider ranges, same add/remove-server effect, same simulate-comparison output — to confirm the React port is behavior-equivalent, not just visually similar.
- **End-to-end**: run backend (`uvicorn`) + frontend (`vite dev`) together locally; walk the full funnel manually — anonymous browse of a topic and its Q&A → register → log in → mark progress → run a flashcard practice session → confirm `next_review_at` updates correctly on repeat review.
- **Recruiter first-impression check** (after Phase 8/9): open the live URL in a fresh incognito window and time the path from landing page to interacting with a playground — should be under 30 seconds and two clicks, with no login wall in the way. Validate the LinkedIn unfurl with a link-preview inspector before posting.
