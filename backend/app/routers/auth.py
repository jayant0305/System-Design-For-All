from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    refresh_expiry,
    verify_password,
)
from app.database import get_db
from app.models import RefreshToken, User
from app.schemas.auth import LoginIn, RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE = "systemcraft_refresh"


# Detected by the placeholder default in Settings.jwt_secret — real deploys must
# override JWT_SECRET, so this doubles as a dev/prod switch with no extra config.
def _is_prod() -> bool:
    return not settings.jwt_secret.startswith("dev-")


def _issue_tokens(user: User, db: Session, response: Response) -> TokenOut:
    raw = generate_refresh_token()
    db.add(RefreshToken(user_id=user.id, token_hash=hash_refresh_token(raw), expires_at=refresh_expiry()))
    db.commit()
    prod = _is_prod()
    response.set_cookie(
        REFRESH_COOKIE,
        raw,
        httponly=True,
        secure=prod,
        # frontend (Vercel) and backend (Railway/etc.) are different origins in
        # prod, so the cookie needs SameSite=None to be sent cross-site at all;
        # SameSite=None requires Secure, which is why the two are tied together.
        # Lax is fine (and required, since it works without HTTPS) for local dev.
        samesite="none" if prod else "lax",
        max_age=settings.refresh_token_days * 86400,
        # path must cover the proxied dev path (/api/auth/*) as well as direct /auth/*
        path="/",
    )
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)):
    exists = db.scalar(select(User).where(User.email == body.email.lower()))
    if exists:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(
        email=body.email.lower(),
        hashed_password=hash_password(body.password),
        display_name=body.display_name or body.email.split("@")[0],
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _issue_tokens(user, db, response)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user is None or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return _issue_tokens(user, db, response)


def _valid_refresh_row(request: Request, db: Session) -> tuple[RefreshToken, User]:
    raw = request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise HTTPException(status_code=401, detail="No refresh token")
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw)))
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if row is None or row.revoked_at is not None or row.expires_at < now:
        raise HTTPException(status_code=401, detail="Refresh token invalid or expired")
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")
    return row, user


@router.post("/refresh", response_model=TokenOut)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    row, user = _valid_refresh_row(request, db)
    # rotate: revoke old, issue new
    row.revoked_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    return _issue_tokens(user, db, response)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    raw = request.cookies.get(REFRESH_COOKIE)
    if raw:
        row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw)))
        if row and row.revoked_at is None:
            row.revoked_at = datetime.now(timezone.utc).replace(tzinfo=None)
            db.commit()
    prod = _is_prod()
    response.delete_cookie(REFRESH_COOKIE, path="/", secure=prod, samesite="none" if prod else "lax")
