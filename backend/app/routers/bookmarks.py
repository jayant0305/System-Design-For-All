from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models import Bookmark, Topic, User

router = APIRouter(prefix="/bookmarks", tags=["bookmarks"])


class BookmarkIn(BaseModel):
    topic_slug: str
    section_id: int | None = None
    note_text: str | None = None


class BookmarkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    topic_id: int
    section_id: int | None
    note_text: str | None


@router.get("", response_model=list[BookmarkOut])
def list_bookmarks(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Bookmark).where(Bookmark.user_id == user.id)).all()


@router.post("", response_model=BookmarkOut, status_code=status.HTTP_201_CREATED)
def create_bookmark(body: BookmarkIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    topic = db.scalar(select(Topic).where(Topic.slug == body.topic_slug))
    if topic is None:
        raise HTTPException(status_code=404, detail="Topic not found")
    row = Bookmark(user_id=user.id, topic_id=topic.id, section_id=body.section_id, note_text=body.note_text)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/{bookmark_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bookmark(bookmark_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(Bookmark, bookmark_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    db.delete(row)
    db.commit()
