from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.spaced_repetition import review as sm2_review
from app.database import get_db
from app.models import InterviewQuestion, QuestionPractice, Topic, TopicProgress, User
from app.schemas.progress import (
    PracticeStatsOut,
    ReviewIn,
    ReviewOut,
    TopicProgressIn,
    TopicProgressOut,
)
from app.schemas.question import QuestionOut

router = APIRouter(prefix="/progress", tags=["progress"])


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/topics", response_model=list[TopicProgressOut])
def my_topic_progress(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(TopicProgress).where(TopicProgress.user_id == user.id)).all()


@router.put("/topics/{slug}", response_model=TopicProgressOut)
def update_topic_progress(
    slug: str,
    body: TopicProgressIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    topic = db.scalar(select(Topic).where(Topic.slug == slug))
    if topic is None:
        raise HTTPException(status_code=404, detail="Topic not found")
    row = db.scalar(
        select(TopicProgress).where(
            TopicProgress.user_id == user.id, TopicProgress.topic_id == topic.id
        )
    )
    if row is None:
        row = TopicProgress(user_id=user.id, topic_id=topic.id, sections_read=[])
        db.add(row)
    if body.sections_read is not None:
        merged = set(row.sections_read or []) | set(body.sections_read)
        row.sections_read = sorted(merged)
    if body.status is not None:
        row.status = body.status
        if body.status == "completed" and row.completed_at is None:
            row.completed_at = _utcnow_naive()
    db.commit()
    db.refresh(row)
    return row


@router.get("/questions/due", response_model=list[QuestionOut])
def due_questions(
    topic: str | None = None,
    limit: int = 20,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = _utcnow_naive()
    q = select(InterviewQuestion)
    if topic:
        t = db.scalar(select(Topic).where(Topic.slug == topic))
        if t is None:
            raise HTTPException(status_code=404, detail="Topic not found")
        q = q.where(InterviewQuestion.topic_id == t.id)

    practiced = {
        p.question_id: p
        for p in db.scalars(select(QuestionPractice).where(QuestionPractice.user_id == user.id)).all()
    }
    due: list[InterviewQuestion] = []
    for question in db.scalars(q.order_by(InterviewQuestion.topic_id, InterviewQuestion.order_index)).all():
        p = practiced.get(question.id)
        if p is None or p.next_review_at is None or p.next_review_at <= now:
            due.append(question)
        if len(due) >= limit:
            break
    return due


@router.post("/questions/{question_id}/review", response_model=ReviewOut)
def review_question(
    question_id: int,
    body: ReviewIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question = db.get(InterviewQuestion, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    row = db.scalar(
        select(QuestionPractice).where(
            QuestionPractice.user_id == user.id, QuestionPractice.question_id == question_id
        )
    )
    if row is None:
        row = QuestionPractice(
            user_id=user.id,
            question_id=question_id,
            times_seen=0,
            interval_days=0.0,
            ease_factor=2.5,
        )
        db.add(row)
    interval, ease, next_at = sm2_review(body.quality, row.interval_days, row.ease_factor)
    row.last_result = body.quality
    row.times_seen += 1
    row.last_reviewed_at = _utcnow_naive()
    row.next_review_at = next_at.replace(tzinfo=None)
    row.interval_days = interval
    row.ease_factor = ease
    db.commit()
    return ReviewOut(
        question_id=question_id,
        interval_days=interval,
        ease_factor=ease,
        next_review_at=next_at,
    )


@router.get("/questions/stats", response_model=PracticeStatsOut)
def practice_stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = _utcnow_naive()
    total = db.scalar(select(func.count()).select_from(InterviewQuestion)) or 0
    rows = db.scalars(select(QuestionPractice).where(QuestionPractice.user_id == user.id)).all()
    reviewed = len(rows)
    due_reviewed = sum(1 for r in rows if r.next_review_at is None or r.next_review_at <= now)
    never_seen = total - reviewed
    return PracticeStatsOut(total_questions=total, reviewed=reviewed, due_now=never_seen + due_reviewed)
