from datetime import datetime

from pydantic import BaseModel, Field


class LoanCreate(BaseModel):
    book_id: int = Field(gt=0)
    user_id: int = Field(gt=0)
    due_at: datetime


class LoanRead(LoanCreate):
    id: int
    issued_at: datetime
    returned_at: datetime | None
