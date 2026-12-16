from typing import Annotated

from fastapi import APIRouter, Query, status
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.core.dependencies import PaginationDep, StoreDep
from app.core.errors import problem
from app.repositories.memory import AuthorHasBooks
from app.schemas.author import AuthorCreate, AuthorRead, AuthorUpdate
from app.schemas.book import BookRead
from app.schemas.common import Page

router = APIRouter(prefix="/authors", tags=["authors"])
AUTHOR_SORT_PATTERN = r"^-?(name|id)(,-?(name|id))?$"


@router.get("", response_model=Page[AuthorRead], status_code=200, summary="List authors")
def list_authors(
    store: StoreDep,
    pagination: PaginationDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    sort: Annotated[str, Query(pattern=AUTHOR_SORT_PATTERN)] = "name",
) -> Page[AuthorRead]:
    authors = store.list_authors()
    if q:
        authors = [author for author in authors if q.casefold() in author.name.casefold()]
    for field in reversed(sort.split(",")):
        authors.sort(key=lambda author: getattr(author, field.lstrip("-")),
                     reverse=field.startswith("-"))
    total = len(authors)
    start = (pagination.page - 1) * pagination.size
    return Page[AuthorRead](items=authors[start:start + pagination.size], total=total,
                            page=pagination.page, size=pagination.size)


@router.post("", response_model=AuthorRead, status_code=status.HTTP_201_CREATED,
             summary="Create author")
def create_author(data: AuthorCreate, store: StoreDep) -> AuthorRead:
    return store.create_author(data)


@router.get("/{author_id}", response_model=AuthorRead, status_code=200,
            summary="Get author", responses={404: {"description": "Author not found"}})
def get_author(author_id: int, store: StoreDep) -> AuthorRead:
    author = store.get_author(author_id)
    if author is None:
        raise problem(404, ("path", "author_id"), "Author not found")
    return author


@router.patch("/{author_id}", response_model=AuthorRead, status_code=200,
              summary="Update author", responses={404: {"description": "Author not found"}})
def update_author(author_id: int, data: AuthorUpdate, store: StoreDep) -> AuthorRead:
    current = store.get_author(author_id)
    if current is None:
        raise problem(404, ("path", "author_id"), "Author not found")
    try:
        merged = AuthorCreate.model_validate({**current.model_dump(exclude={"id"}),
                                              **data.model_dump(exclude_unset=True)})
    except ValidationError as error:
        raise RequestValidationError(error.errors()) from error
    updated = store.replace_author(author_id, merged)
    if updated is None:
        raise problem(404, ("path", "author_id"), "Author not found")
    return updated


@router.delete("/{author_id}", response_model=None, status_code=status.HTTP_204_NO_CONTENT,
               summary="Delete author", responses={404: {"description": "Author not found"},
                                                   409: {"description": "Author has books"}})
def delete_author(author_id: int, store: StoreDep) -> None:
    try:
        deleted = store.delete_author(author_id)
    except AuthorHasBooks as error:
        raise problem(409, ("path", "author_id"), "Author has books") from error
    if not deleted:
        raise problem(404, ("path", "author_id"), "Author not found")


@router.get("/{author_id}/books", response_model=Page[BookRead], status_code=200,
            summary="List author's books", responses={404: {"description": "Author not found"}})
def list_author_books(author_id: int, store: StoreDep, pagination: PaginationDep) -> Page[BookRead]:
    author = store.get_author(author_id)
    if author is None:
        raise problem(404, ("path", "author_id"), "Author not found")
    books = sorted((book for book in store.list_books() if book.author_id == author_id),
                   key=lambda book: book.id)
    total = len(books)
    start = (pagination.page - 1) * pagination.size
    return Page[BookRead](items=[BookRead(**vars(book), author=author)
                                 for book in books[start:start + pagination.size]],
                          total=total, page=pagination.page, size=pagination.size)
