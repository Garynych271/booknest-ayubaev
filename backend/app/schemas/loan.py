from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LoanCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    book_id: int = Field(gt=0)
    due_at: datetime


class LoanRead(BaseModel):
    id: int
    book_id: int
    user_id: int
    issued_at: datetime
    due_at: datetime
    returned_at: datetime | None
