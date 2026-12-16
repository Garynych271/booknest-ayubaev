from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.auth import CurrentUser, OwnedLoan, require_role
from app.core.dependencies import LoanServiceDep, PaginationDep
from app.schemas.common import Page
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
def issue_loan(data: LoanCreate, service: LoanServiceDep, user: CurrentUser) -> LoanRead:
    return service.issue(data, user.id)


@router.get("", response_model=Page[LoanRead])
def list_loans(service: LoanServiceDep, pagination: PaginationDep,
               _user: Annotated[object, Depends(require_role("librarian"))]) -> Page[LoanRead]:
    return service.list(pagination.page, pagination.size)


@router.get("/{loan_id}", response_model=LoanRead)
def get_loan(loan: OwnedLoan, service: LoanServiceDep) -> LoanRead:
    return service.read(loan)


@router.post("/{loan_id}/return", response_model=LoanRead)
def return_loan(loan: OwnedLoan, service: LoanServiceDep) -> LoanRead:
    return service.return_loan(loan)
