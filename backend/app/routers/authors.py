from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.auth import require_role
from app.core.dependencies import AuthorServiceDep, PaginationDep
from app.schemas.author import AuthorCreate, AuthorRead, AuthorUpdate
from app.schemas.book import BookRead
from app.schemas.common import Page

router = APIRouter(prefix="/authors", tags=["authors"])
AUTHOR_SORT_PATTERN = r"^-?(name|id)(,-?(name|id))?$"


@router.get("", response_model=Page[AuthorRead], status_code=200, summary="List authors")
def list_authors(
    service: AuthorServiceDep,
    pagination: PaginationDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    sort: Annotated[str, Query(pattern=AUTHOR_SORT_PATTERN)] = "name",
) -> Page[AuthorRead]:
    return service.list(q, sort, pagination.page, pagination.size)


@router.post("", response_model=AuthorRead, status_code=status.HTTP_201_CREATED,
             summary="Create author")
def create_author(data: AuthorCreate, service: AuthorServiceDep,
                  _user: Annotated[object, Depends(require_role("librarian"))]) -> AuthorRead:
    return service.create(data)


@router.get("/{author_id}", response_model=AuthorRead, status_code=200,
            summary="Get author", responses={404: {"description": "Author not found"}})
def get_author(author_id: int, service: AuthorServiceDep) -> AuthorRead:
    return service.get(author_id)


@router.patch("/{author_id}", response_model=AuthorRead, status_code=200,
              summary="Update author", responses={404: {"description": "Author not found"}})
def update_author(author_id: int, data: AuthorUpdate, service: AuthorServiceDep,
                  _user: Annotated[object, Depends(require_role("librarian"))]) -> AuthorRead:
    return service.update(author_id, data)


@router.delete("/{author_id}", response_model=None, status_code=status.HTTP_204_NO_CONTENT,
               summary="Delete author", responses={404: {"description": "Author not found"},
                                                   409: {"description": "Author has books"}})
def delete_author(author_id: int, service: AuthorServiceDep,
                  _user: Annotated[object, Depends(require_role("librarian"))]) -> None:
    service.delete(author_id)


@router.get("/{author_id}/books", response_model=Page[BookRead], status_code=200,
            summary="List author's books", responses={404: {"description": "Author not found"}})
def list_author_books(author_id: int, service: AuthorServiceDep,
                      pagination: PaginationDep) -> Page[BookRead]:
    return service.books_by_author(author_id, pagination.page, pagination.size)
