from pydantic import BaseModel, ConfigDict


class SectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_index: int
    type: str
    heading: str
    body_markdown: str
    table_data: dict | None = None
    pros: list | None = None
    cons: list | None = None
    callouts: list | None = None


class GlossaryTermOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    term: str
    definition: str


class DiagramOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    component_key: str
    title: str
    kind: str
    order_index: int
    description: str
    is_interactive: bool


class TopicListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    chapter_tag: str
    accent_color: str
    summary: str
    order_index: int
    question_count: int = 0
    has_playground: bool = False


class TopicDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    chapter_tag: str
    accent_color: str
    summary: str
    order_index: int
    sections: list[SectionOut]
    glossary: list[GlossaryTermOut]
    diagrams: list[DiagramOut]
