from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Diagram, InterviewQuestion, Topic
from app.schemas.question import QuestionOut
from app.schemas.topic import TopicDetail, TopicListItem

router = APIRouter(prefix="/topics", tags=["topics"])


@router.get("", response_model=list[TopicListItem])
def list_topics(db: Session = Depends(get_db)):
    topics = db.scalars(
        select(Topic).where(Topic.is_published).order_by(Topic.order_index)
    ).all()
    q_counts = dict(
        db.execute(
            select(InterviewQuestion.topic_id, func.count()).group_by(InterviewQuestion.topic_id)
        ).all()
    )
    interactive = {
        row[0]
        for row in db.execute(
            select(Diagram.topic_id).where(Diagram.is_interactive).distinct()
        ).all()
    }
    out = []
    for t in topics:
        item = TopicListItem.model_validate(t)
        item.question_count = q_counts.get(t.id, 0)
        item.has_playground = t.id in interactive
        out.append(item)
    return out


@router.get("/{slug}", response_model=TopicDetail)
def get_topic(slug: str, db: Session = Depends(get_db)):
    topic = db.scalar(
        select(Topic)
        .where(Topic.slug == slug, Topic.is_published)
        .options(
            selectinload(Topic.sections),
            selectinload(Topic.glossary),
            selectinload(Topic.diagrams),
        )
    )
    if topic is None:
        raise HTTPException(status_code=404, detail="Topic not found")
    return topic


@router.get("/{slug}/questions", response_model=list[QuestionOut])
def get_topic_questions(slug: str, db: Session = Depends(get_db)):
    topic = db.scalar(select(Topic).where(Topic.slug == slug, Topic.is_published))
    if topic is None:
        raise HTTPException(status_code=404, detail="Topic not found")
    return db.scalars(
        select(InterviewQuestion)
        .where(InterviewQuestion.topic_id == topic.id)
        .order_by(InterviewQuestion.order_index)
    ).all()
