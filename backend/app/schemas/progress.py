from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TopicProgressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    topic_id: int
    status: str
    sections_read: list
    last_viewed_at: datetime | None = None
    completed_at: datetime | None = None


class TopicProgressIn(BaseModel):
    sections_read: list[int] | None = None
    status: str | None = Field(default=None, pattern="^(not_started|in_progress|completed)$")


class ReviewIn(BaseModel):
    quality: str = Field(pattern="^(again|hard|good|easy)$")


class ReviewOut(BaseModel):
    question_id: int
    interval_days: float
    ease_factor: float
    next_review_at: datetime


class PracticeStatsOut(BaseModel):
    total_questions: int
    reviewed: int
    due_now: int
