from typing import Annotated

from fastapi import Depends, Query, Request
from pydantic import BaseModel, Field

from app.repositories.memory import MemoryStore


class Pagination(BaseModel):
    page: int = Field(ge=1)
    size: int = Field(ge=1, le=100)


def get_store(request: Request) -> MemoryStore:
    return request.app.state.store


def get_pagination(
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Pagination:
    return Pagination(page=page, size=size)


StoreDep = Annotated[MemoryStore, Depends(get_store)]
PaginationDep = Annotated[Pagination, Depends(get_pagination)]
