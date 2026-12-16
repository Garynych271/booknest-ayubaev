from pydantic import BaseModel, Field, field_validator


def clean_name(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Имя автора не может состоять из пробелов")
    return value


class AuthorBase(BaseModel):
    name: str = Field(min_length=1, max_length=120, examples=["Станислав Лем"])
    bio: str | None = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        return clean_name(value)


class AuthorCreate(AuthorBase):
    pass


class AuthorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    bio: str | None = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Имя автора не может быть null")
        return clean_name(value)


class AuthorRead(AuthorBase):
    id: int
