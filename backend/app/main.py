from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.routers import bookmarks
from app.routers import auth, progress, topics

app = FastAPI(title="SystemCraft API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(topics.router)
app.include_router(progress.router)
app.include_router(bookmarks.router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.on_event("startup")
def create_tables():
    # Dev convenience for SQLite; production Postgres runs Alembic migrations instead.
    Base.metadata.create_all(bind=engine)
