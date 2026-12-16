from datetime import UTC, datetime

from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import problem
from app.repositories.sql import LoanRepository
from app.schemas.loan import LoanCreate, LoanRead


class LoanService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.loans = LoanRepository(db)

    def issue(self, data: LoanCreate) -> LoanRead:
        issued_at = datetime.now(UTC)
        if data.due_at.tzinfo is None or data.due_at <= issued_at:
            raise RequestValidationError(
                [
                    {
                        "loc": ("body", "due_at"),
                        "msg": "Срок возврата должен быть позже выдачи",
                        "type": "value_error",
                    }
                ]
            )
        if not self.loans.user_exists(data.user_id):
            raise problem(404, ("body", "user_id"), "Читатель не найден")
        if not self.loans.book_exists(data.book_id):
            raise problem(404, ("body", "book_id"), "Книга не найдена")
        if not self.loans.reserve(data.book_id):
            raise problem(409, ("body", "book_id"), "Нет доступных экземпляров")
        try:
            loan = self.loans.issue(data.book_id, data.user_id, issued_at, data.due_at)
            self.db.commit()
        except IntegrityError as error:
            self.db.rollback()
            raise problem(409, ("body", "book_id"), "Выдачу не удалось сохранить") from error
        return LoanRead(
            id=loan.id,
            book_id=loan.book_id,
            user_id=loan.user_id,
            issued_at=loan.issued_at,
            due_at=loan.due_at,
            returned_at=loan.returned_at,
        )
