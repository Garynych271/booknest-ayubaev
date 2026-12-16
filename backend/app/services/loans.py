from datetime import UTC, datetime

from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import problem
from app.repositories.sql import LoanRepository
from app.schemas.common import Page
from app.schemas.loan import LoanCreate, LoanRead


class LoanService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.loans = LoanRepository(db)

    def issue(self, data: LoanCreate, user_id: int) -> LoanRead:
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
        if not self.loans.user_exists(user_id):
            raise problem(404, ("body", "user_id"), "Читатель не найден")
        if not self.loans.book_exists(data.book_id):
            raise problem(404, ("body", "book_id"), "Книга не найдена")
        if not self.loans.reserve(data.book_id):
            raise problem(409, ("body", "book_id"), "Нет доступных экземпляров")
        try:
            loan = self.loans.issue(data.book_id, user_id, issued_at, data.due_at)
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

    @staticmethod
    def read(loan) -> LoanRead:
        return LoanRead(id=loan.id, book_id=loan.book_id, user_id=loan.user_id,
                        issued_at=loan.issued_at, due_at=loan.due_at,
                        returned_at=loan.returned_at)

    def list(self, page: int, size: int) -> Page[LoanRead]:
        items, total = self.loans.list(page, size)
        return Page[LoanRead](items=[self.read(item) for item in items], total=total,
                              page=page, size=size)

    def return_loan(self, loan) -> LoanRead:
        if not self.loans.return_loan(loan.id, datetime.now(UTC)):
            raise problem(409, ("path", "loan_id"), "Книга уже возвращена")
        self.db.commit()
        self.db.refresh(loan)
        return self.read(loan)
