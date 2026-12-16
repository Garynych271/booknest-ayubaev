from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.core.dependencies import PaginationDep, StoreDep
from app.repositories.memory import BookRecord, DuplicateISBN
from app.schemas.book import BookCreate, BookRead, BookUpdate, Genre
from app.schemas.common import Page

router = APIRouter(prefix="/books", tags=["books"])
BOOK_SORT_PATTERN = r"^-?(title|year|isbn|id)(,-?(title|year|isbn|id))?$"


def to_read(book: BookRecord, store: StoreDep) -> BookRead:
    author = store.get_author(book.author_id)
    return BookRead(**vars(book), author=author)


def sort_books(books: list[BookRecord], sort: str) -> list[BookRecord]:
    for field in reversed(sort.split(",")):
        descending = field.startswith("-")
        name = field.lstrip("-")
        books.sort(key=lambda book: getattr(book, name), reverse=descending)
    return books


@router.get("", response_model=Page[BookRead], status_code=200, summary="Список книг")
def list_books(
    store: StoreDep,
    pagination: PaginationDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    genre: Genre | None = None,
    available_only: bool = False,
    sort: Annotated[str, Query(pattern=BOOK_SORT_PATTERN)] = "title",
) -> Page[BookRead]:
    """Search, filter, sort and paginate the in-memory catalog."""
    books = store.list_books()
    if q:
        needle = q.casefold()
        books = [book for book in books if needle in book.title.casefold()
                 or needle in store.get_author(book.author_id).name.casefold()]
    if genre:
        books = [book for book in books if book.genre == genre]
    if available_only:
        books = [book for book in books if book.available_copies > 0]
    sort_books(books, sort)
    total = len(books)
    start = (pagination.page - 1) * pagination.size
    return Page[BookRead](items=[to_read(book, store) for book in books[start:start + pagination.size]],
                          total=total, page=pagination.page, size=pagination.size)


@router.get("/{book_id}", response_model=BookRead, status_code=200, summary="Детали книги",
            responses={404: {"description": "Книга не найдена"}})
def get_book(book_id: int, store: StoreDep) -> BookRead:
    book = store.get_book(book_id)
    if book is None:
        raise HTTPException(status_code=404, detail="Книга не найдена")
    return to_read(book, store)


@router.post("", response_model=BookRead, status_code=status.HTTP_201_CREATED,
             summary="Создать книгу", responses={404: {"description": "Автор не найден"},
                                                    409: {"description": "ISBN уже существует"}})
def create_book(data: BookCreate, store: StoreDep) -> BookRead:
    if store.get_author(data.author_id) is None:
        raise HTTPException(status_code=404, detail="Автор не найден")
    try:
        book = store.create_book(data)
    except DuplicateISBN as error:
        raise HTTPException(status_code=409, detail="ISBN уже существует") from error
    return to_read(book, store)


@router.patch("/{book_id}", response_model=BookRead, status_code=200,
              summary="Изменить книгу", responses={404: {"description": "Книга или автор не найдены"},
                                                    409: {"description": "ISBN уже существует"}})
def update_book(book_id: int, data: BookUpdate, store: StoreDep) -> BookRead:
    current = store.get_book(book_id)
    if current is None:
        raise HTTPException(status_code=404, detail="Книга не найдена")
    changes = data.model_dump(exclude_unset=True)
    try:
        merged = BookCreate.model_validate({**vars(current), **changes})
    except ValidationError as error:
        raise RequestValidationError(error.errors()) from error
    if store.get_author(merged.author_id) is None:
        raise HTTPException(status_code=404, detail="Автор не найден")
    try:
        updated = store.replace_book(book_id, merged)
    except DuplicateISBN as error:
        raise HTTPException(status_code=409, detail="ISBN уже существует") from error
    return to_read(updated, store)


@router.delete("/{book_id}", response_model=None, status_code=status.HTTP_204_NO_CONTENT,
               summary="Удалить книгу", responses={404: {"description": "Книга не найдена"}})
def delete_book(book_id: int, store: StoreDep) -> None:
    if not store.delete_book(book_id):
        raise HTTPException(status_code=404, detail="Книга не найдена")
