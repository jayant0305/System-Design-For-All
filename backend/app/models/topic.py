from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(120))
    chapter_tag: Mapped[str] = mapped_column(String(40), default="")
    accent_color: Mapped[str] = mapped_column(String(16), default="#38bdf8")
    summary: Mapped[str] = mapped_column(Text, default="")
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[str] = mapped_column(DateTime, server_default=func.now())

    sections = relationship("Section", back_populates="topic", cascade="all, delete-orphan", order_by="Section.order_index")
    glossary = relationship("GlossaryTerm", back_populates="topic", cascade="all, delete-orphan")
    diagrams = relationship("Diagram", back_populates="topic", cascade="all, delete-orphan", order_by="Diagram.order_index")
    questions = relationship("InterviewQuestion", back_populates="topic", cascade="all, delete-orphan", order_by="InterviewQuestion.order_index")


class Section(Base):
    __tablename__ = "sections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id"), index=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    # concept | comparison_table | callout | pros_cons | summary
    type: Mapped[str] = mapped_column(String(30), default="concept")
    heading: Mapped[str] = mapped_column(String(200), default="")
    body_markdown: Mapped[str] = mapped_column(Text, default="")
    table_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    pros: Mapped[list | None] = mapped_column(JSON, nullable=True)
    cons: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # interview_tip | real_world | warning (per-section optional callouts)
    callouts: Mapped[list | None] = mapped_column(JSON, nullable=True)

    topic = relationship("Topic", back_populates="sections")


class GlossaryTerm(Base):
    __tablename__ = "glossary_terms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id"), index=True)
    term: Mapped[str] = mapped_column(String(120))
    definition: Mapped[str] = mapped_column(Text)

    topic = relationship("Topic", back_populates="glossary")


class Diagram(Base):
    __tablename__ = "diagrams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id"), index=True)
    component_key: Mapped[str] = mapped_column(String(80))
    title: Mapped[str] = mapped_column(String(160))
    # high_level | low_level | distributed | extra
    kind: Mapped[str] = mapped_column(String(30), default="high_level")
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    description: Mapped[str] = mapped_column(Text, default="")
    is_interactive: Mapped[bool] = mapped_column(Boolean, default=False)

    topic = relationship("Topic", back_populates="diagrams")
