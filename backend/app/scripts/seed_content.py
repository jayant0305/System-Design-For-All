"""Idempotent content seeder: reads content/topics/*.json and upserts by topic slug.

Run from backend/:  python -m app.scripts.seed_content
"""

import json
from pathlib import Path

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Diagram, GlossaryTerm, InterviewQuestion, Section, Topic

CONTENT_DIR = Path(__file__).resolve().parents[2] / "content" / "topics"


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    files = sorted(CONTENT_DIR.glob("*.json"))
    if not files:
        print(f"No content files found in {CONTENT_DIR}")
        return
    for path in files:
        data = json.loads(path.read_text())
        topic = db.scalar(select(Topic).where(Topic.slug == data["slug"]))
        if topic is None:
            topic = Topic(slug=data["slug"])
            db.add(topic)
        topic.title = data["title"]
        topic.chapter_tag = data.get("chapter_tag", "")
        topic.accent_color = data.get("accent_color", "#38bdf8")
        topic.summary = data.get("summary", "")
        topic.order_index = data.get("order_index", 0)
        topic.is_published = data.get("is_published", True)
        db.flush()

        # replace children wholesale — content files are the source of truth
        for child in (Section, GlossaryTerm, Diagram, InterviewQuestion):
            db.query(child).filter(child.topic_id == topic.id).delete()

        for i, s in enumerate(data.get("sections", [])):
            db.add(
                Section(
                    topic_id=topic.id,
                    order_index=s.get("order", i + 1),
                    type=s.get("type", "concept"),
                    heading=s.get("heading", ""),
                    body_markdown=s.get("body_markdown", ""),
                    table_data=s.get("table"),
                    pros=s.get("pros"),
                    cons=s.get("cons"),
                    callouts=s.get("callouts"),
                )
            )
        for g in data.get("glossary", []):
            db.add(GlossaryTerm(topic_id=topic.id, term=g["term"], definition=g["definition"]))
        for i, d in enumerate(data.get("diagrams", [])):
            db.add(
                Diagram(
                    topic_id=topic.id,
                    component_key=d["key"],
                    title=d["title"],
                    kind=d.get("kind", "high_level"),
                    order_index=i + 1,
                    description=d.get("description", ""),
                    is_interactive=d.get("is_interactive", False),
                )
            )
        for i, q in enumerate(data.get("questions", [])):
            db.add(
                InterviewQuestion(
                    topic_id=topic.id,
                    order_index=q.get("order", i + 1),
                    question_markdown=q["question"],
                    answer_markdown=q["answer"],
                    difficulty=q.get("difficulty", "core"),
                )
            )
        db.commit()
        print(f"seeded: {data['slug']}")
    db.close()


if __name__ == "__main__":
    seed()
