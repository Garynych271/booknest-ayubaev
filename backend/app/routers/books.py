from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.auth import require_role
from app.core.dependencies import BookServiceDep, PaginationDep
from app.schemas.book import BookCreate, BookRead, BookUpdate, Genre
from app.schemas.common import Page

router = APIRouter(prefix="/books", tags=["books"])
BOOK_SORT_PATTERN = r"^-?(title|year|isbn|id)(,-?(title|year|isbn|id))?$"


@router.get("", response_model=Page[BookRead], status_code=200, summary="Список книг")
def list_books(
    service: BookServiceDep,
    pagination: PaginationDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    genre: Genre | None = None,
    available_only: bool = False,
    sort: Annotated[str, Query(pattern=BOOK_SORT_PATTERN)] = "title",
) -> Page[BookRead]:
    return service.list(q, genre, available_only, sort, pagination.page, pagination.size)


@router.get("/{book_id}", response_model=BookRead, status_code=200, summary="Детали книги",
            responses={404: {"description": "Книга не найдена"}})
def get_book(book_id: int, service: BookServiceDep) -> BookRead:
    return service.get(book_id)


@router.post("", response_model=BookRead, status_code=status.HTTP_201_CREATED,
             summary="Создать книгу", responses={404: {"description": "Автор не найден"},
                                                    409: {"description": "ISBN уже существует"}})
def create_book(data: BookCreate, service: BookServiceDep,
                _user: Annotated[object, Depends(require_role("librarian"))]) -> BookRead:
    return service.create(data)


@router.patch("/{book_id}", response_model=BookRead, status_code=200,
              summary="Изменить книгу",
              responses={404: {"description": "Книга или автор не найдены"},
                         409: {"description": "ISBN уже существует"}})
def update_book(book_id: int, data: BookUpdate, service: BookServiceDep,
                _user: Annotated[object, Depends(require_role("librarian"))]) -> BookRead:
    return service.update(book_id, data)


@router.delete("/{book_id}", response_model=None, status_code=status.HTTP_204_NO_CONTENT,
               summary="Удалить книгу", responses={404: {"description": "Книга не найдена"}})
def delete_book(book_id: int, service: BookServiceDep,
                _user: Annotated[object, Depends(require_role("librarian"))]) -> None:
    service.delete(book_id)
