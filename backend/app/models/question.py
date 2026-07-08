from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id"), index=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    question_markdown: Mapped[str] = mapped_column(Text)
    answer_markdown: Mapped[str] = mapped_column(Text)
    # core | followup | advanced
    difficulty: Mapped[str] = mapped_column(String(20), default="core")

    topic = relationship("Topic", back_populates="questions")
