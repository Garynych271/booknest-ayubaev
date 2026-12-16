from fastapi import APIRouter, status

from app.core.dependencies import LoanServiceDep
from app.schemas.loan import LoanCreate, LoanRead

router = APIRouter(prefix="/loans", tags=["loans"])


@router.post(
    "",
    response_model=LoanRead,
    status_code=status.HTTP_201_CREATED,
    summary="Выдать книгу",
    responses={
        404: {"description": "Книга или читатель не найдены"},
        409: {"description": "Нет свободных экземпляров"},
    },
)
def issue_loan(data: LoanCreate, service: LoanServiceDep) -> LoanRead:
    return service.issue(data)
