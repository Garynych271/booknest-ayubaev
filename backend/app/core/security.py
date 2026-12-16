"""Password hashing and signed short-lived access/refresh tokens."""

from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Literal

from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class SecuritySettings(BaseSettings):
    secret_key: str = Field(min_length=32)
    access_token_seconds: int = Field(default=1200, ge=30, le=1800)
    refresh_token_seconds: int = Field(default=604800, ge=60, le=604800)
    cors_origins: list[str] = Field(default_factory=list)
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def settings() -> SecuritySettings:
    return SecuritySettings()


passwords = CryptContext(schemes=["bcrypt"], deprecated="auto")
TokenType = Literal["access", "refresh"]


def hash_password(password: str) -> str:
    return passwords.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return passwords.verify(password, password_hash)


def create_token(user_id: int, role: str, token_type: TokenType) -> str:
    now = datetime.now(UTC)
    ttl = (
        settings().access_token_seconds
        if token_type == "access"
        else settings().refresh_token_seconds
    )
    payload = {"sub": str(user_id), "role": role, "iat": now, "exp": now + timedelta(seconds=ttl),
               "type": token_type}
    return jwt.encode(payload, settings().secret_key, algorithm="HS256")


def decode_token(token: str, expected_type: TokenType) -> tuple[int, str]:
    try:
        payload = jwt.decode(token, settings().secret_key, algorithms=["HS256"])
        if set(payload) != {"sub", "role", "iat", "exp", "type"}:
            raise JWTError("Unexpected claims")
        if payload["type"] != expected_type or payload["role"] not in {"member", "librarian"}:
            raise JWTError("Wrong token type or role")
        if not isinstance(payload["sub"], str) or not payload["sub"].isdecimal():
            raise JWTError("Invalid subject")
        if not isinstance(payload["iat"], int) or not isinstance(payload["exp"], int):
            raise JWTError("Invalid timestamps")
        if payload["iat"] > int(datetime.now(UTC).timestamp()) + 30:
            raise JWTError("Future token")
        return int(payload["sub"]), payload["role"]
    except (JWTError, KeyError, TypeError, ValueError) as error:
        raise ValueError("Invalid or expired token") from error
