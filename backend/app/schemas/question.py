from pydantic import BaseModel, ConfigDict


class QuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    topic_id: int
    order_index: int
    question_markdown: str
    answer_markdown: str
    difficulty: str
