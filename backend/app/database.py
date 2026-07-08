from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    # small pool + pre-ping: serverless spins up many short-lived instances, each
    # with its own pool, so a large default pool risks exhausting the DB's
    # connection limit; pre-ping avoids errors from connections gone stale
    # between invocations (harmless on a long-running server too).
    pool_size=3,
    max_overflow=2,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
