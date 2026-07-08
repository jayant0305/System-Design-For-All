"""SM-2-lite scheduling: Anki-style 4-button quality mapped onto the SM-2 ease/interval model."""

from datetime import datetime, timedelta, timezone

QUALITY_AGAIN = "again"
QUALITY_HARD = "hard"
QUALITY_GOOD = "good"
QUALITY_EASY = "easy"

MIN_EASE = 1.3


def review(quality: str, interval_days: float, ease_factor: float) -> tuple[float, float, datetime]:
    """Return (new_interval_days, new_ease_factor, next_review_at)."""
    if quality == QUALITY_AGAIN:
        ease = max(MIN_EASE, ease_factor - 0.2)
        interval = 0.0  # due again this session; next_review in 10 minutes
        next_at = datetime.now(timezone.utc) + timedelta(minutes=10)
        return interval, ease, next_at

    if quality == QUALITY_HARD:
        ease = max(MIN_EASE, ease_factor - 0.15)
        interval = max(1.0, interval_days * 1.2) if interval_days else 1.0
    elif quality == QUALITY_GOOD:
        ease = ease_factor
        interval = interval_days * ease_factor if interval_days else 1.0
    elif quality == QUALITY_EASY:
        ease = ease_factor + 0.15
        interval = interval_days * ease_factor * 1.3 if interval_days else 3.0
    else:
        raise ValueError(f"unknown quality: {quality}")

    next_at = datetime.now(timezone.utc) + timedelta(days=interval)
    return interval, ease, next_at
