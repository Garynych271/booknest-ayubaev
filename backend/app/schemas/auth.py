from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def password_policy(cls, value: str) -> str:
        if (len(value.encode("utf-8")) > 72 or not any(ch.isalpha() for ch in value)
                or not any(ch.isdigit() for ch in value)):
            raise ValueError("Password needs letters and digits and must fit in 72 UTF-8 bytes")
        return value


class UserRead(BaseModel):
    id: int
    email: EmailStr
    role: Literal["member", "librarian"]
    is_active: bool


class Tokens(BaseModel):
    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class AccessToken(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
