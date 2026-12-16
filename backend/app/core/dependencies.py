from typing import Annotated

from fastapi import Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.catalog import AuthorService, BookService
from app.services.loans import LoanService


class Pagination(BaseModel):
    page: int = Field(ge=1)
    size: int = Field(ge=1, le=100)


def get_pagination(
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Pagination:
    return Pagination(page=page, size=size)


DbDep = Annotated[Session, Depends(get_db)]
PaginationDep = Annotated[Pagination, Depends(get_pagination)]


def get_author_service(db: DbDep) -> AuthorService:
    return AuthorService(db)


def get_book_service(db: DbDep) -> BookService:
    return BookService(db)


def get_loan_service(db: DbDep) -> LoanService:
    return LoanService(db)


AuthorServiceDep = Annotated[AuthorService, Depends(get_author_service)]
BookServiceDep = Annotated[BookService, Depends(get_book_service)]
LoanServiceDep = Annotated[LoanService, Depends(get_loan_service)]
