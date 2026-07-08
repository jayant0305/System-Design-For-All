# SystemCraft — Engineering Guide

> A complete, first-principles walkthrough of how this project is built, why each
> decision was made, and how it goes from source code to a live URL.
>
> **Audience:** written so that someone who has *never used Python* can follow the
> backend, and used as senior-level interview preparation. Every concept is tied to
> the actual code in this repository, so you can speak to real decisions, not theory.

---

## Table of Contents

1. [What this project is](#1-what-this-project-is)
2. [The 30-second architecture](#2-the-30-second-architecture)
3. [Technology choices — and why](#3-technology-choices--and-why)
4. [Python crash course (for this codebase)](#4-python-crash-course-for-this-codebase)
5. [Backend architecture](#5-backend-architecture)
6. [The database layer](#6-the-database-layer)
7. [Authentication deep dive](#7-authentication-deep-dive)
8. [Dependency injection & the request lifecycle](#8-dependency-injection--the-request-lifecycle)
9. [Spaced repetition (the SM-2 algorithm)](#9-spaced-repetition-the-sm-2-algorithm)
10. [The content pipeline](#10-the-content-pipeline)
11. [Frontend architecture](#11-frontend-architecture)
12. [End-to-end request walkthrough](#12-end-to-end-request-walkthrough)
13. [Local development workflow](#13-local-development-workflow)
14. [Deployment workflow](#14-deployment-workflow)
15. [Security model](#15-security-model)
16. [Interview questions (30)](#16-interview-questions-30)

---

## 1. What this project is

**SystemCraft** is an interactive learning platform for system-design concepts. It has
three pillars:

- **Read** — topics (Cache, Rate Limiting, Consistent Hashing, Key-Value Store, Unique ID
  Generation) rendered from structured content.
- **Play** — hand-built interactive diagrams (a consistent-hashing ring you can add servers
  to, a rate limiter you can flood, a quorum you can break, a Snowflake ID you can decode).
- **Practice** — interview questions drilled with Anki-style spaced repetition.

It is a **full-stack, multi-user product**: real accounts, real authentication, per-user
progress tracking, and a scheduling algorithm — not a static blog. The project itself is
proof of the skills it teaches.

**The stack in one line:** a Python **FastAPI** backend talking to **PostgreSQL** via the
**SQLAlchemy** ORM, and a **React** (plain JavaScript) single-page app built with **Vite**,
deployed as a static site. Frontend and backend are separate deployments that communicate
over HTTPS + JSON.

---

## 2. The 30-second architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                             THE BROWSER                               │
│   React SPA (Vite build) — served as static files from a CDN         │
│   • React Router   • TanStack Query (server-state cache)             │
│   • An API client that holds a short-lived access token in memory    │
└───────────────────────────────┬─────────────────────────────────────┘
                                 │  HTTPS + JSON
                                 │  Authorization: Bearer <access token>
                                 │  Cookie: refresh token (httpOnly)
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         THE FASTAPI BACKEND                          │
│                                                                      │
│   Routers   → validate the request, enforce auth                    │
│   Schemas   → Pydantic models that define the request/response shape │
│   Services  → pure logic (e.g. the spaced-repetition algorithm)      │
│   Models    → SQLAlchemy ORM classes (one per database table)        │
│   Database  → engine + session, one session per request             │
└───────────────────────────────┬─────────────────────────────────────┘
                                 │  SQL over an SSL connection
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          POSTGRESQL (Neon)                          │
│   10 tables: users, refresh_tokens, topics, sections, glossary,     │
│   diagrams, interview_questions, topic_progress, question_practice, │
│   bookmarks                                                         │
└─────────────────────────────────────────────────────────────────────┘
```

**Why split frontend and backend?** They have different runtimes (JavaScript vs Python),
different scaling profiles (static files vs stateful API), and different deploy cadences. A
static frontend can sit on a global CDN and load instantly; the API can scale and be secured
independently. The tradeoff is that you now own **CORS** and **cross-origin cookies** — both
covered below.

---

## 3. Technology choices — and why

Being able to justify each choice (and name the alternative you rejected) is exactly what a
senior interview probes for.

| Layer | Choice | Why | Alternative rejected |
|---|---|---|---|
| Backend framework | **FastAPI** | Async-capable, automatic request validation and OpenAPI docs from type hints, minimal boilerplate | Django (heavier, batteries we don't need); Flask (less built-in validation) |
| ORM | **SQLAlchemy 2.0** | The de-facto Python ORM; typed models; works with SQLite locally and Postgres in prod with zero code change | Raw SQL (more error-prone); Tortoise/Prisma (smaller ecosystems) |
| Database | **PostgreSQL** (Neon) | Relational data with clear relationships; JSONB for flexible content; battle-tested | MongoDB (our data is relational); MySQL (Postgres has richer JSON + types) |
| Local DB | **SQLite** | Zero-setup file database for development | Running Postgres locally (unnecessary friction) |
| Validation | **Pydantic v2** | Defines request/response schemas as classes; validates and serializes automatically | Manual validation (verbose, error-prone) |
| Password hashing | **Argon2** | Winner of the Password Hashing Competition; memory-hard, resists GPU cracking | bcrypt (older, weaker); SHA-256 (catastrophically wrong for passwords) |
| Tokens | **JWT** (PyJWT) | Stateless access tokens the API can verify without a DB lookup | Server-side sessions (require shared session store) |
| Frontend build | **Vite** | Fast dev server with HMR; optimized production bundles | Create React App (deprecated, slow) |
| Frontend framework | **React** (plain JS) | Component model, huge ecosystem; JS keeps the barrier low | Next.js (SSR we don't need — backend is a separate API) |
| Server state | **TanStack Query** | Caching, deduplication, background refetch for API data | Redux (overkill for server data); manual `fetch` + `useState` |
| Routing | **React Router** | Standard client-side routing for SPAs | — |

---

## 4. Python crash course (for this codebase)

If you have never read Python, these are the exact features you'll meet in this repo.

### Indentation is syntax
Python uses indentation instead of `{ }`. A block is defined by being indented under its
header line (which ends in `:`).

```python
def review(quality, interval_days, ease_factor):   # function definition
    if quality == "again":                          # the ':' opens a block
        return 0.0                                  # indented = inside the block
```

### Type hints
The `name: type` and `-> type` annotations are **hints**. Python doesn't enforce them at
runtime, but FastAPI and Pydantic *read* them to auto-validate data. This is the key trick
that makes FastAPI so terse.

```python
def create_access_token(user_id: int) -> str:
    #                             ^^^ takes an int   ^^^ returns a string
```

### Decorators (`@something`)
A decorator wraps a function to add behavior. In FastAPI, `@router.get("/topics")` means
"call this function when a GET request hits `/topics`."

```python
@router.get("/topics")           # decorator: registers the route
def list_topics(...):
    ...
```

### Classes
Blueprints for objects. Our database tables and request schemas are classes.

```python
class User(Base):                # 'User' inherits from 'Base'
    email: Mapped[str] = mapped_column(String(255), unique=True)
```

### `Depends(...)` — dependency injection
FastAPI's mechanism for supplying a function with things it needs (a database session, the
current user). You declare a parameter as `= Depends(get_db)` and FastAPI runs `get_db` and
passes the result in. This is covered in depth in section 8.

### Virtual environments
Python installs packages per-project into a `.venv/` folder so projects don't collide. You
"activate" it, then `pip install` reads `requirements.txt`. Node's equivalent is
`node_modules/` + `package.json`.

| Python term | JavaScript/Node equivalent |
|---|---|
| `pip` | `npm` |
| `requirements.txt` | `package.json` (dependencies) |
| `.venv/` | `node_modules/` |
| `uvicorn` | `node` running an Express server |
| Pydantic model | a Zod/TypeScript schema |

---

## 5. Backend architecture

### Directory layout

```
backend/
├── api/
│   └── index.py            # Vercel serverless entrypoint (imports the app)
├── app/
│   ├── main.py             # FastAPI app: middleware + router registration
│   ├── config.py           # Settings read from environment variables
│   ├── database.py         # Engine, session factory, get_db dependency
│   ├── core/
│   │   ├── security.py     # Password hashing + JWT + refresh tokens
│   │   ├── deps.py         # get_current_user auth dependency
│   │   └── spaced_repetition.py   # Pure SM-2 scheduling function
│   ├── models/             # SQLAlchemy ORM classes (the database schema)
│   ├── schemas/            # Pydantic request/response models
│   ├── routers/            # HTTP endpoints grouped by feature
│   └── scripts/
│       └── seed_content.py # Loads content/*.json into the database
├── content/topics/*.json   # Source of truth for all learning content
├── requirements.txt        # Python dependencies
└── vercel.json             # Routes all paths to the serverless function
```

### The layered flow

A request flows through clean layers, each with one job:

```
HTTP request
   │
   ▼
Router        "/progress/questions/{id}/review"  — parse URL, enforce auth
   │
   ▼
Schema        ReviewIn — validate the JSON body ({"quality": "good"})
   │
   ▼
Service       spaced_repetition.review(...) — pure business logic, no I/O
   │
   ▼
Model         QuestionPractice — SQLAlchemy object mapped to a table row
   │
   ▼
Database      one Session, committed at the end of the request
   │
   ▼
Schema        ReviewOut — serialize the result back to JSON
   │
   ▼
HTTP response
```

**Why layers matter (interview point):** the spaced-repetition logic is a *pure function* —
no database, no HTTP. That makes it unit-testable in isolation and reusable. Routers stay
thin (parse + delegate). This separation is what lets a codebase grow without turning into
spaghetti.

### `main.py` — the composition root

```python
app = FastAPI(title="SystemCraft API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,   # only our frontend may call us
    allow_credentials=True,                    # allow the refresh cookie
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)      # /auth/*
app.include_router(topics.router)    # /topics/*
app.include_router(progress.router)  # /progress/*
app.include_router(bookmarks.router) # /bookmarks/*
```

`CORSMiddleware` is critical because the frontend and backend live on **different origins**
in production. Browsers block cross-origin requests unless the server explicitly opts in with
CORS headers. `allow_credentials=True` is what permits the httpOnly refresh cookie to travel.

---

## 6. The database layer

### The engine and the session

```python
# database.py
engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_size=3,          # small pool: serverless spins up many instances
    max_overflow=2,
    pool_pre_ping=True,   # test a connection before using it (avoids stale ones)
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

def get_db():
    db = SessionLocal()
    try:
        yield db          # hand the session to the endpoint
    finally:
        db.close()        # always close it, even if the endpoint raised
```

- **Engine** — the connection pool + dialect. Created once, shared by the whole app.
- **Session** — a "workspace" for one unit of work. We create **one per request** and close
  it when the request ends. The `yield` pattern guarantees cleanup.
- **`pool_pre_ping`** — serverless functions go idle; a pooled connection can be dead when
  the function wakes. Pre-ping does a cheap check and silently reconnects. This is a classic
  serverless-plus-database gotcha.
- **`pool_size=3`** — each cold serverless instance opens its own pool. A large default pool
  × many instances can exhaust the database's connection limit. Small pools + a pooled
  connection string (Neon's pgBouncer endpoint) prevent this.

### The models — one class per table

SQLAlchemy 2.0 uses typed `Mapped[...]` columns. Example (the `User` table):

```python
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(80), default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    refresh_tokens = relationship("RefreshToken", back_populates="user",
                                  cascade="all, delete-orphan")
```

Key ideas visible here:

- **`unique=True, index=True` on email** — enforces no duplicate accounts and makes login
  lookups fast.
- **We store `hashed_password`, never the password.** More in section 7.
- **`relationship(...)`** — lets you write `user.refresh_tokens` in Python and have
  SQLAlchemy issue the join. `cascade="all, delete-orphan"` means deleting a user deletes
  their tokens automatically.

### The data model (entity relationships)

```
users ──1:N── refresh_tokens          (a user has many refresh tokens; each rotated on use)
users ──1:N── topic_progress          (per-user reading progress, UNIQUE(user, topic))
users ──1:N── question_practice       (per-user SR schedule, UNIQUE(user, question))
users ──1:N── bookmarks

topics ──1:N── sections               (concept / comparison_table / pros_cons / summary)
topics ──1:N── glossary_terms
topics ──1:N── diagrams               (is_interactive flag drives the playground)
topics ──1:N── interview_questions ──1:N── question_practice
```

**JSONB columns (a deliberate design choice):** `sections.table_data`, `sections.pros`,
`sections.cons`, and `sections.callouts` are stored as JSON, not normalized into their own
tables. Reason: those shapes vary wildly per topic and are **only ever rendered, never
queried or filtered** at the database level. Normalizing them would add joins and migrations
for zero benefit. This is a real "know when *not* to normalize" talking point.

**Composite uniqueness:** `UniqueConstraint("user_id", "topic_id")` on `topic_progress`
guarantees one progress row per user per topic — the database enforces the invariant, not
application code.

---

## 7. Authentication deep dive

This is the most interview-rich part of the project. The scheme is **short-lived JWT access
tokens + long-lived, rotating, hashed refresh tokens in an httpOnly cookie**.

### Passwords: Argon2

```python
_hasher = PasswordHasher()

def hash_password(password: str) -> str:
    return _hasher.hash(password)          # returns a salted Argon2 hash

def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except VerifyMismatchError:
        return False
```

- We **never store plaintext passwords.** We store an Argon2 hash.
- Argon2 is **memory-hard** — it deliberately uses lots of RAM, which defeats the massively
  parallel GPU/ASIC attacks that break fast hashes like SHA-256.
- The salt is generated and embedded automatically, so two users with the same password get
  different hashes (defeats rainbow tables).

### Access tokens: JWT

```python
def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),                               # subject = who
        "iat": now,                                        # issued-at
        "exp": now + timedelta(minutes=15),                # expires in ~15 min
        "type": "access",
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")
```

- A JWT is three base64 parts: header, payload, **signature**. The signature is an HMAC of
  the first two parts using our secret. The API can verify a token's authenticity **without a
  database lookup** — that's what "stateless" means.
- **Short lifetime (15 min)** limits the blast radius if a token leaks: it's useless soon.
- Sent by the frontend on every request as `Authorization: Bearer <token>`.
- **Stored in JavaScript memory only** (a module variable), never in `localStorage`. This
  matters — see the XSS note below.

### Refresh tokens: rotating, hashed, httpOnly

The access token is short-lived, so how does a user stay logged in for weeks? The **refresh
token**.

```python
def _issue_tokens(user, db, response):
    raw = generate_refresh_token()                       # 48 random bytes, url-safe
    db.add(RefreshToken(user_id=user.id,
                        token_hash=hash_refresh_token(raw),  # store only the SHA-256 hash
                        expires_at=refresh_expiry()))         # ~30 days
    db.commit()
    prod = _is_prod()
    response.set_cookie(
        REFRESH_COOKIE, raw,
        httponly=True,                                   # JS cannot read it
        secure=prod,                                     # HTTPS-only in prod
        samesite="none" if prod else "lax",              # cross-site in prod
        max_age=settings.refresh_token_days * 86400,
        path="/",
    )
    return TokenOut(access_token=create_access_token(user.id), ...)
```

Four security properties, each deliberate:

1. **httpOnly** — JavaScript literally cannot read this cookie, so an XSS bug can't steal it.
   (The access token lives in JS memory and dies on refresh; the *durable* credential is the
   one JS can't touch. This is why we don't put anything in `localStorage`.)
2. **We store only the SHA-256 hash** of the refresh token in the DB. If the database leaks,
   the raw tokens are not in it — an attacker can't use the stolen rows to log in. (SHA-256 is
   fine here, unlike for passwords, because the token is already 48 bytes of high entropy —
   there's nothing to brute-force.)
3. **Rotation** — every time the token is used to refresh, the old row is revoked and a new
   token is issued:

   ```python
   @router.post("/refresh")
   def refresh(request, response, db):
       row, user = _valid_refresh_row(request, db)
       row.revoked_at = datetime.now(...)   # revoke the old one
       db.commit()
       return _issue_tokens(user, db, response)   # issue a fresh one
   ```

   Rotation enables **theft detection**: if a stolen token is used after the legitimate user
   already rotated it, the revoked row is a signal something is wrong.
4. **SameSite = None + Secure in production** — because the frontend
   (`system-design-for-all.vercel.app`) and backend (`...-backend.vercel.app`) are different
   sites, the cookie must be `SameSite=None` to be sent cross-site at all, and browsers
   require `Secure` (HTTPS) whenever `SameSite=None`. In local dev, where Vite proxies the API
   to the same origin, `SameSite=Lax` is used (and works without HTTPS). **This exact
   distinction was a real bug we fixed before deploying** — with `Lax`, sessions silently
   failed to survive a page reload once the two were on different domains.

### The complete auth flow

```
Register/Login ──► access token (in JS memory) + refresh cookie (httpOnly, set by server)
      │
      ▼
Every API call ──► sends Authorization: Bearer <access token>
      │
      ▼
Access token expires (15 min) ──► next call returns 401
      │
      ▼
API client silently POSTs /auth/refresh (cookie sent automatically)
      │
      ├─ cookie valid  ──► new access token + rotated cookie ──► retry original call
      └─ cookie invalid ──► user is logged out
```

The frontend half of this (the silent 401 → refresh → retry) lives in `api/client.js` and is
described in section 11.

---

## 8. Dependency injection & the request lifecycle

FastAPI's `Depends` is how endpoints get what they need without wiring it manually.

```python
@router.get("/questions/due")
def due_questions(
    topic: str | None = None,                       # from the query string
    limit: int = 20,                                # from the query string, default 20
    user: User = Depends(get_current_user),         # injected: enforces auth
    db: Session = Depends(get_db),                  # injected: a DB session
):
    ...
```

When a request arrives, FastAPI:

1. Parses `topic` and `limit` from the URL query string, coercing types (`limit` becomes an
   `int`, or returns a 422 error if it can't).
2. Runs `get_db()`, opening a session, and passes it as `db`.
3. Runs `get_current_user(...)`, which itself depends on the `Authorization` header:

   ```python
   def get_current_user(credentials = Depends(_bearer), db = Depends(get_db)) -> User:
       if credentials is None:
           raise HTTPException(401, "Not authenticated")
       user_id = decode_access_token(credentials.credentials)   # verify JWT signature
       if user_id is None:
           raise HTTPException(401, "Invalid or expired token")
       user = db.get(User, user_id)
       if user is None or not user.is_active:
           raise HTTPException(401, "User not found")
       return user
   ```

4. Only if all dependencies succeed does the endpoint body run. **Auth is enforced simply by
   declaring `user: User = Depends(get_current_user)`** — public endpoints (like `/topics`)
   just omit it. This is clean, declarative security: you can tell at a glance whether an
   endpoint is protected.

5. After the endpoint returns, the `finally` in `get_db` closes the session.

**Interview point:** DI makes endpoints testable (you can inject a fake DB), keeps
cross-cutting concerns (auth, sessions) out of business logic, and makes the security posture
of each route self-documenting.

---

## 9. Spaced repetition (the SM-2 algorithm)

The practice feature uses a simplified **SM-2** algorithm (the same family Anki uses) to
schedule when each question should reappear. This is a pure function — no database, no HTTP —
which makes it trivially testable.

```python
def review(quality, interval_days, ease_factor):
    """Return (new_interval_days, new_ease_factor, next_review_at)."""
    if quality == "again":                      # you failed the card
        ease = max(1.3, ease_factor - 0.2)      # make it easier to reach again
        interval = 0.0                          # show again this session
        return interval, ease, now + 10 minutes

    if quality == "hard":
        ease = max(1.3, ease_factor - 0.15)
        interval = max(1.0, interval_days * 1.2)
    elif quality == "good":
        ease = ease_factor                       # unchanged
        interval = interval_days * ease_factor
    elif quality == "easy":
        ease = ease_factor + 0.15                # reward: grows faster next time
        interval = interval_days * ease_factor * 1.3

    return interval, ease, now + interval days
```

- **`ease_factor`** (starts at 2.5) is a per-card multiplier — how fast its interval grows.
- **`interval_days`** is how long until the card is next due.
- Rating a card **Easy** grows both; **Hard** shrinks the ease; **Again** resets the interval
  and re-shows it in ~10 minutes. Ease is floored at 1.3 so a card never gets stuck.

The endpoint that uses it stores the result per user+question:

```python
@router.post("/questions/{question_id}/review")
def review_question(question_id, body, user, db):
    row = get_or_create QuestionPractice(user, question)   # defaults: ease 2.5, interval 0
    interval, ease, next_at = sm2_review(body.quality, row.interval_days, row.ease_factor)
    row.times_seen += 1
    row.next_review_at = next_at
    row.interval_days = interval
    row.ease_factor = ease
    db.commit()
```

The `due` endpoint then returns questions where `next_review_at <= now` (or never seen).
**Note the explicit initialization** of `times_seen=0, interval_days=0.0, ease_factor=2.5`
when creating a new row — this was a real bug fix: without it, `row.times_seen += 1` crashed
on `None`.

---

## 10. The content pipeline

Learning content is **not** hardcoded in the app and **not** in the database by hand. It
lives in version-controlled JSON files (`content/topics/*.json`), and a seeder loads them.

```python
# seed_content.py — idempotent: safe to run repeatedly
for path in sorted(CONTENT_DIR.glob("*.json")):
    data = json.loads(path.read_text())
    topic = db.scalar(select(Topic).where(Topic.slug == data["slug"]))
    if topic is None:
        topic = Topic(slug=data["slug"])          # insert
        db.add(topic)
    topic.title = data["title"]                    # ...or update
    ...
    db.flush()

    # children are replaced wholesale — the JSON file is the source of truth
    for child in (Section, GlossaryTerm, Diagram, InterviewQuestion):
        db.query(child).filter(child.topic_id == topic.id).delete()
    # ...then re-insert sections, glossary, diagrams, questions from the JSON
    db.commit()
```

**Why this design:**

- **Idempotent upsert-by-slug** — running the seeder twice produces the same result. Editing
  a topic is: edit the JSON, re-run the seeder.
- **Content is in Git** — every content change is diffable, reviewable, and revertable.
- **Decouples content authoring from schema** — non-code changes don't touch Python.

This is also exactly what we ran once against the production Neon database to populate it.

---

## 11. Frontend architecture

### Directory layout

```
frontend/src/
├── main.jsx               # App entry: mounts React, providers, global CSS
├── App.jsx                # Route table
├── api/
│   ├── client.js          # fetch wrapper + 401 refresh-retry interceptor
│   ├── auth.js  topics.js  progress.js
├── hooks/
│   ├── useAuth.jsx        # Auth context: user, login, logout, session resume
│   └── useTheme.js        # Dark/light toggle, persisted
├── components/
│   ├── layout/AppShell.jsx     # Header, nav, footer, scroll effects
│   ├── content/                # Markdown, tables, callouts, glossary renderers
│   └── diagrams/               # The interactive playground framework
├── pages/                 # One component per route
└── styles/                # theme.css (tokens) + global.css
```

### Server state: TanStack Query

Instead of manually juggling `fetch` + `useState` + loading flags, components declare what
data they need:

```jsx
const { data: topics, isLoading } = useQuery({
  queryKey: ['topics'],
  queryFn: getTopics,
});
```

TanStack Query caches by `queryKey`, dedupes concurrent requests, and refetches in the
background. When a review is submitted, the code calls
`queryClient.invalidateQueries({ queryKey: ['due'] })` to mark the queue stale and reload it.

### The API client and the silent-refresh interceptor

`client.js` centralizes every backend call and implements the frontend half of the auth flow:

```javascript
const BASE = import.meta.env.VITE_API_BASE_URL || '/api';
let accessToken = null;                          // in memory only — never localStorage

export async function api(path, options = {}) {
  let res = await rawRequest(path, options);     // sends Bearer token + credentials

  // one silent refresh-and-retry on 401 (but not for /auth/* itself)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    const refreshed = await rawRequest('/auth/refresh', { method: 'POST' });
    if (refreshed.ok) {
      const data = await refreshed.json();
      setAccessToken(data.access_token);         // store the new token
      res = await rawRequest(path, options);     // retry the original request
    } else {
      onSessionExpired();                        // give up → log out
    }
  }
  return res;
}
```

- **`credentials: 'include'`** on every fetch is what sends the httpOnly refresh cookie.
- **`VITE_API_BASE_URL`** — in production this is the backend's URL, baked in at build time.
  In dev it's unset, so calls go to `/api` and Vite's proxy forwards them to `localhost:8000`
  (making them same-origin, which is why dev can use `SameSite=Lax`).

### Auth context — resuming a session

On page load, `AuthProvider` tries `/auth/refresh` using the cookie. If it succeeds, the user
is silently logged back in without re-entering credentials:

```jsx
useEffect(() => {
  authApi.refresh()
    .then((data) => { setAccessToken(data.access_token); setUser(data.user); })
    .catch(() => {})                       // no valid cookie → stay logged out
    .finally(() => setLoading(false));
}, []);
```

### The interactive diagram framework

The playgrounds are **hand-built SVG rendered as React JSX** — no charting library. A
registry maps a string key (stored on the `Diagram` row) to a lazy-loaded component:

```javascript
export const DIAGRAM_REGISTRY = {
  consistent_hashing_ring:  lazy(() => import('./consistent-hashing/...')),
  rate_limiting_algorithms: lazy(() => import('./rate-limiting/...')),
  key_value_store_quorum:   lazy(() => import('./key-value-store/...')),
  unique_id_snowflake:      lazy(() => import('./unique-id-generation/...')),
};
```

- **`lazy(...)`** code-splits each playground into its own bundle, loaded only when needed.
- Diagrams marked `is_interactive: false` fall back to a static placeholder.
- Shared control primitives (Slider, ButtonGroup, StatBox, Legend, CompareBars) are reused
  across all four playgrounds — building the framework before adding topics is the whole
  point of the abstraction.

### Design system

`theme.css` defines CSS custom properties (tokens) for a "refined dark premium" look —
near-black surfaces, one accent color, serif display type (Fraunces). Light and dark are
just two sets of the same variables, toggled by a `data-theme` attribute on `<html>`.
Because everything references tokens, the entire theme can change from one file.

---

## 12. End-to-end request walkthrough

Concretely, what happens when a logged-in user rates a flashcard **"Good"**:

1. **Browser** — user clicks Good. The React component calls
   `reviewQuestion(cardId, 'good')`.
2. **API client** — `POST /progress/questions/42/review` with body `{"quality":"good"}`,
   header `Authorization: Bearer <access token>`, and `credentials: 'include'`.
3. **CORS** — the browser first checks the response is allowed for this origin (the backend's
   `CORS_ORIGINS` includes the frontend URL, so it is).
4. **FastAPI routing** — matches the route, extracts `question_id=42`.
5. **Dependencies run** — `get_db` opens a session; `get_current_user` verifies the JWT
   signature and loads the `User`. If the token had expired, this returns **401**, and the
   API client's interceptor silently refreshes and retries (step 2 again with a new token).
6. **Schema validation** — `ReviewIn` confirms `quality` is one of the allowed values.
7. **Business logic** — `spaced_repetition.review("good", interval, ease)` computes the new
   schedule (pure function).
8. **Persistence** — the `QuestionPractice` row is updated (`times_seen += 1`,
   `next_review_at`, etc.) and `db.commit()` writes it to Postgres.
9. **Serialization** — `ReviewOut` turns the result into JSON.
10. **Response** — 200 with the new `next_review_at`. TanStack Query invalidates the `due`
    cache; the next card loads.

---

## 13. Local development workflow

### Backend

```bash
cd backend
python -m venv .venv                 # create an isolated environment
source .venv/bin/activate            # activate it (Windows: .venv\Scripts\activate)
pip install -r requirements.txt      # install dependencies

# no DATABASE_URL set → falls back to SQLite (a local file), zero setup
uvicorn app.main:app --reload --port 8000
```

- `uvicorn` is the ASGI server that runs the FastAPI app (`app.main:app` = "the `app` object
  in `app/main.py`").
- `--reload` restarts on code changes.
- Interactive API docs are auto-generated at `http://localhost:8000/docs`.

Seed the local database once:

```bash
python -m app.scripts.seed_content
```

### Frontend

```bash
cd frontend
npm install
npm run dev                          # Vite dev server on http://localhost:5173
```

Vite proxies `/api/*` to `localhost:8000`, so frontend and backend are same-origin in dev —
no CORS, no cross-site cookie issues.

### Running both

Two terminals: `uvicorn ...` in one, `npm run dev` in the other. Open `localhost:5173`.

---

## 14. Deployment workflow

The production topology: **frontend and backend are two separate Vercel projects from the
same GitHub repo, plus a managed Neon Postgres database.**

```
GitHub repo (main branch)
     │
     ├──► Vercel Project A  (Root Directory: frontend)
     │        Vite build → static files on Vercel's CDN
     │        Env: VITE_API_BASE_URL = <backend URL>
     │        → https://system-design-for-all.vercel.app
     │
     └──► Vercel Project B  (Root Directory: backend)
              Python serverless function (api/index.py)
              Env: DATABASE_URL, JWT_SECRET, CORS_ORIGINS
              → https://system-design-for-all-backend.vercel.app
                                │
                                ▼
                   Neon PostgreSQL (managed, SSL)
```

### Step-by-step

**1. Push to GitHub.** Both Vercel projects deploy automatically on push to `main`.

**2. Frontend project (Vercel).**
- Root Directory = `frontend`. Vercel auto-detects Vite (build `vite build`, output `dist`).
- Env var `VITE_API_BASE_URL` = the backend's URL (baked in at build time — a change requires
  a redeploy).
- `frontend/vercel.json` rewrites all paths to `index.html` so client-side routes like
  `/topics/cache` don't 404 on refresh (SPA fallback).

**3. Database (Neon).**
- Create a free Postgres project; copy the **pooled** connection string (pgBouncer endpoint,
  which suits serverless).
- Create the schema and seed content once, from your machine, pointed at Neon:
  ```bash
  cd backend
  DATABASE_URL="<neon-url>" .venv/bin/python -c "import app.models; \
    from app.database import Base, engine; Base.metadata.create_all(bind=engine)"
  DATABASE_URL="<neon-url>" .venv/bin/python -m app.scripts.seed_content
  ```

**4. Backend project (Vercel).**
- Root Directory = `backend`. Vercel detects the Python function at `api/index.py`, which is
  just `from app.main import app`.
- `backend/vercel.json` routes every path to that function so FastAPI's own routing works.
- Env vars:
  - `DATABASE_URL` = the Neon pooled connection string
  - `JWT_SECRET` = a long random secret (anything **not** starting with `dev-`; that prefix is
    what flips the app into production cookie behavior)
  - `CORS_ORIGINS` = the frontend URL, exactly, no trailing slash

**5. Wire them together.** Frontend's `VITE_API_BASE_URL` → backend URL; backend's
`CORS_ORIGINS` → frontend URL. Redeploy the frontend after setting its env var.

**6. Verify.** Open the frontend in incognito, register, hard-refresh — you should stay
logged in (proves the cross-site refresh cookie works).

### Gotchas we actually hit (and the fixes)

These are gold in an interview — real debugging, not theory:

| Symptom | Root cause | Fix |
|---|---|---|
| Platform `404 NOT_FOUND` on every route | No serverless entrypoint existed (`api/index.py` and `vercel.json` weren't committed) | Add `api/index.py` (`from app.main import app`) + `vercel.json` rewrite |
| `FUNCTION_INVOCATION_FAILED` (500) | (a) `psycopg2-binary` was gated behind `python_version >= 3.13`, so the Postgres driver never installed; (b) the startup hook tried to create a SQLite file on Vercel's read-only filesystem | Install `psycopg2-binary` unconditionally; guard `create_all` to only run for SQLite |
| Sessions don't survive page reload once deployed | Refresh cookie was `SameSite=Lax`, which isn't sent cross-site (frontend and backend are different domains) | Switch to `SameSite=None; Secure` in production |
| Connection errors after the function idles | Pooled DB connections go stale on serverless | `pool_pre_ping=True` + small pool + Neon's pooled endpoint |
| SPA route 404s on refresh | Static host doesn't know client-side routes | `vercel.json` rewrite all paths → `index.html` |

### Why not one deployment for both?

You *can* host the Python backend on Vercel serverless (we do). But be able to articulate the
tradeoff: serverless functions **cold-start** (a first request after idle is slower) and have
**no persistent filesystem or long-lived connections** — which is exactly why the DB pool is
tiny, why we use a pooled Postgres endpoint, and why nothing writes to local disk. A
long-running container (e.g. Railway, Fly.io) avoids cold starts and keeps warm connections,
at the cost of always-on hosting. Both are valid; know when you'd pick which.

---

## 15. Security model

A consolidated view — useful as a checklist and an interview summary.

- **Passwords:** Argon2 (memory-hard), salted automatically, never stored in plaintext.
- **Access tokens:** JWT, HMAC-signed, 15-minute lifetime, verified without a DB hit, held in
  JS memory (not `localStorage`).
- **Refresh tokens:** 48 bytes of entropy, stored **hashed** (SHA-256) so a DB leak doesn't
  expose usable tokens, delivered in an **httpOnly** cookie (immune to XSS theft), **rotated**
  on every use (enables theft detection), `Secure` + `SameSite=None` in production.
- **Transport:** HTTPS everywhere; `Secure` cookies won't travel over plain HTTP.
- **CORS:** `allow_origins` is an explicit allowlist (the frontend URL), not `*` — required
  anyway because `allow_credentials=True` forbids the wildcard.
- **Authorization:** enforced declaratively via `Depends(get_current_user)`; a route is public
  iff it omits that dependency.
- **SQL injection:** not possible — SQLAlchemy parameterizes every query; we never build SQL
  strings.
- **Secrets:** `JWT_SECRET` and `DATABASE_URL` come from environment variables, never
  committed. `.env`, `*.db`, `.venv`, and `node_modules` are gitignored.
- **Input validation:** every request body is validated by a Pydantic schema before the
  endpoint runs; invalid input is a 422 before any logic executes.

---

## 16. Interview questions (30)

Organized by theme. Each answer references a real decision in this project so you can say
*"in my project I…"* — the strongest form of answer.

### Architecture & system design

**1. Why did you split the frontend and backend into separate deployments?**
Different runtimes (JS vs Python), scaling profiles (static CDN files vs a stateful API), and
release cadences. The frontend is static and globally cached; the API scales and is secured
independently. The cost is owning CORS and cross-origin cookies, which I handled explicitly.

**2. Walk me through what happens when a user logs in and later loads a protected page.**
Login returns a short-lived JWT (kept in JS memory) and sets an httpOnly refresh cookie. Each
API call sends the JWT as a Bearer token. When it expires, the next call gets a 401; the API
client silently POSTs `/auth/refresh` (the cookie rides along), gets a new token, and retries.
On a fresh page load, `AuthProvider` calls `/auth/refresh` on mount to resume the session.

**3. Why JWT for access tokens but a database-backed token for refresh?**
JWTs are stateless — the API verifies the signature without a DB lookup, which is cheap and
scales. But statelessness means you can't easily revoke a JWT, so I keep its lifetime short
(15 min). The refresh token is long-lived, so it must be revocable — hence a DB row I can mark
`revoked_at`, and I rotate it on every use.

**4. How do you keep the system stateless enough to scale horizontally?**
Access-token verification needs no shared state, so any instance can serve any request. The
only shared state is Postgres. There's no server-side session store to synchronize.

**5. Why is the learning content in JSON files seeded into the DB rather than authored
directly in the database?**
Content lives in Git — diffable, reviewable, revertable. The seeder is an idempotent
upsert-by-slug, so editing content is "edit JSON, re-run seeder." It decouples content
authoring from schema and code.

**6. When would you *not* normalize a database, and where did you apply that?**
When data is only rendered, never queried or filtered. My `sections` table stores
`table_data`, `pros`, `cons`, and `callouts` as JSON columns because their shapes vary per
topic and the DB never filters on them. Normalizing would add joins and migrations for no
query benefit.

### Authentication & security

**7. Why Argon2 over bcrypt or SHA-256 for passwords?**
SHA-256 is a fast hash — an attacker with a GPU tries billions/sec, so it's wrong for
passwords. bcrypt is acceptable but older. Argon2 (PHC winner) is memory-hard: it forces high
RAM use per attempt, defeating the parallel GPU/ASIC attacks that make fast hashes breakable.
Salting is automatic, so identical passwords hash differently.

**8. Why store the refresh token hashed if it's already random?**
Defense in depth. If the database leaks, I don't want usable credentials in it. I store only
the SHA-256 hash; a stolen row can't be replayed. SHA-256 (not Argon2) is fine here because
the token already has 48 bytes of entropy — there's nothing to brute-force, so I don't need a
slow hash.

**9. What is token rotation and what does it buy you?**
Every refresh revokes the old token and issues a new one. Besides limiting a leaked token's
window, it enables theft detection: if an old, already-rotated token is presented, that's a
red flag the token was stolen and I can revoke the whole chain.

**10. Why is the access token in memory and not localStorage?**
`localStorage` is readable by any JavaScript, so an XSS bug could exfiltrate a token there.
The access token lives in a module variable and dies on refresh; the durable credential is
the refresh token in an httpOnly cookie, which JS cannot read at all. That's the safer split.

**11. Explain the SameSite cookie issue you hit in production.**
Frontend and backend are different domains, so the refresh cookie is cross-site. `SameSite=Lax`
(fine for same-origin dev via Vite's proxy) isn't sent on cross-site requests, so sessions
died on reload once deployed. The fix was `SameSite=None` in production, which requires
`Secure` (HTTPS). I gate on whether `JWT_SECRET` is still the dev default.

**12. How do you prevent SQL injection?**
I never build SQL strings. SQLAlchemy parameterizes every query, so user input is always
bound as a parameter, never concatenated into SQL.

**13. How is authorization enforced, and how do you know which routes are protected?**
Declaratively: a protected endpoint declares `user: User = Depends(get_current_user)`, which
verifies the JWT and loads the user or raises 401. A public route simply omits it, so the
security posture is visible in the signature.

**14. Where do secrets live and how do you keep them out of the repo?**
`JWT_SECRET` and `DATABASE_URL` are environment variables, set in the host's dashboard. `.env`,
`*.db`, `.venv`, `node_modules` are gitignored. I also verified the staged file list before the
first commit to confirm no `.env` or database file was included.

**15. What's the blast radius if your JWT secret leaks?**
An attacker could forge access tokens for any user. Mitigations: keep the secret in env vars
only, and short token lifetimes limit exposure. Rotating the secret invalidates all existing
access tokens immediately (refresh tokens are DB-backed and unaffected, so users re-auth
gracefully).

### Backend & FastAPI

**16. What does FastAPI's `Depends` actually do?**
Dependency injection. You declare a parameter as `Depends(fn)`; FastAPI runs `fn`, injects its
result, and caches it within the request. I use it for DB sessions and the current user. It
keeps cross-cutting concerns out of business logic and makes endpoints testable with fakes.

**17. Why one database session per request, and how is cleanup guaranteed?**
A session is a unit-of-work workspace; scoping it to one request keeps transactions isolated
and connections short-lived. `get_db` uses a `yield` with a `finally: db.close()`, so the
session is always closed even if the endpoint raises.

**18. How does the app work with SQLite locally but Postgres in production?**
SQLAlchemy abstracts the dialect. The only DB-specific code is `connect_args` for SQLite's
threading flag, chosen by inspecting the URL. Same models, same queries, both databases.

**19. What are Pydantic schemas and why separate them from ORM models?**
Pydantic models define and validate the *API contract* (request/response JSON); SQLAlchemy
models define *database tables*. Separating them means the API shape can differ from storage
(e.g. never exposing `hashed_password`), and invalid input is rejected with a 422 before any
logic runs.

**20. How is business logic kept testable?**
The SM-2 scheduler is a pure function — inputs to outputs, no DB or HTTP. It's unit-testable
in isolation (first review, "again" lapse, "easy" acceleration). Routers stay thin: parse,
delegate, persist.

### Frontend

**21. Why TanStack Query instead of Redux or manual fetch?**
The data is *server state*, not client state. TanStack Query gives caching by key, request
deduplication, background refetch, and cache invalidation for free. Redux would mean
hand-writing all of that. I invalidate the `due` query after a review to reload the queue.

**22. How does the frontend handle an expired access token without the user noticing?**
The API client wraps every call: on a 401 (except for `/auth/*`), it POSTs `/auth/refresh`
once, stores the new token, and retries the original request. If refresh fails, it triggers
logout. The user sees nothing.

**23. Why plain JavaScript instead of TypeScript?**
A deliberate scope choice for this project to keep the barrier low; the backend already
provides typed, validated contracts via Pydantic. In a larger team codebase I'd add TypeScript
for compile-time safety across the frontend.

**24. Why hand-build SVG diagrams instead of using a charting library?**
The shapes (a hash ring, a token-bucket fill, a Snowflake bit layout) don't map onto a generic
chart, and libraries add weight and constraints. Rendering SVG as React JSX gives full control
and lets React's reconciliation handle updates. Shared control primitives are reused across all
four playgrounds.

**25. How does client-side routing survive a page refresh in production?**
A `vercel.json` rewrite sends all paths to `index.html`, so the static host always serves the
SPA and React Router resolves the route client-side. Without it, refreshing `/topics/cache`
would 404.

### Deployment & operations

**26. Walk me through your deployment topology.**
Two Vercel projects from one repo — the frontend (Vite static build on the CDN) and the
backend (Python serverless function) — plus managed Neon Postgres. They're wired by env vars:
the frontend knows the backend URL; the backend allows the frontend origin via CORS and holds
the DB URL and JWT secret.

**27. What special considerations does serverless impose on a database connection?**
Cold instances each open their own pool, so a big pool × many instances can exhaust the DB's
connection limit — I use a small pool and Neon's pooled (pgBouncer) endpoint. Idle functions
leave stale connections, so `pool_pre_ping` validates a connection before use. And nothing may
write to the local filesystem (it's read-only), which is why the SQLite startup hook is guarded.

**28. Tell me about a real bug you debugged in deployment.**
The deployed backend returned `FUNCTION_INVOCATION_FAILED`. Two root causes: `psycopg2-binary`
was gated behind a Python version marker so the Postgres driver never installed, and a startup
hook tried to create a SQLite file on the read-only serverless filesystem. I made psycopg2
unconditional and guarded the table-creation to run only for SQLite. I diagnosed it by curling
`/health` and reading the platform error, then reasoning about what differs between local and
serverless.

**29. What are the tradeoffs of serverless vs a long-running container for this API?**
Serverless: zero idle cost, auto-scaling, but cold starts and no persistent connections/disk.
A container (Railway/Fly): no cold starts and warm connection pools, but always-on cost. For a
demo that must feel instant to a recruiter, an always-on container avoids cold-start latency;
for cost-free hosting, serverless plus a pooled DB endpoint is the pragmatic pick.

**30. How would you run database migrations as the schema evolves?**
Alembic (SQLAlchemy's migration tool) generates versioned migration scripts from model
changes, run as a deploy step (`alembic upgrade head`) before the new code goes live. For this
project I created the initial schema directly from the models and seed content idempotently;
the next step for a team setting is wiring Alembic migrations into the deploy pipeline so
schema changes are versioned and reversible.

---

*This guide reflects the actual implementation in this repository. When discussing it in an
interview, lead with the decision and the tradeoff — that's what distinguishes a senior
engineer from someone who only wired things together.*
