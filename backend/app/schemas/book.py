from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.author import AuthorRead

Genre = Literal["scifi", "history", "poetry", "cs"]


def clean_title(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Название не может состоять из пробелов")
    return value


class BookBase(BaseModel):
    title: str = Field(min_length=1, max_length=200, examples=["Солярис"])
    genre: Genre
    year: int = Field(ge=1450, le=2100)
    isbn: str = Field(pattern=r"^\d{13}$", examples=["9780571311571"])
    summary: str | None = Field(default=None, max_length=1000)

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str) -> str:
        return clean_title(value)


class BookCreate(BookBase):
    author_id: int = Field(gt=0)
    total_copies: int = Field(default=1, ge=1, le=100)
    available_copies: int | None = Field(default=None, ge=0, le=100)

    @model_validator(mode="after")
    def check_copies(self) -> "BookCreate":
        if self.available_copies is None:
            self.available_copies = self.total_copies
        if self.available_copies > self.total_copies:
            raise ValueError("Доступных экземпляров не может быть больше общего числа")
        return self


class BookUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    genre: Genre | None = None
    year: int | None = Field(default=None, ge=1450, le=2100)
    isbn: str | None = Field(default=None, pattern=r"^\d{13}$")
    summary: str | None = Field(default=None, max_length=1000)
    author_id: int | None = Field(default=None, gt=0)
    total_copies: int | None = Field(default=None, ge=1, le=100)
    available_copies: int | None = Field(default=None, ge=0, le=100)

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Название не может быть null")
        return clean_title(value)


class BookRead(BookBase):
    id: int
    author_id: int
    author: AuthorRead
    total_copies: int
    available_copies: int
