from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.exc import IntegrityError

from app.core.auth import CurrentUser, unauthorized
from app.core.dependencies import DbDep
from app.core.security import create_token, decode_token, hash_password, verify_password
from app.repositories.users import UserRepository
from app.schemas.auth import AccessToken, RefreshRequest, RegisterRequest, Tokens, UserRead

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: DbDep) -> UserRead:
    repo = UserRepository(db)
    email = str(data.email).lower()
    if repo.by_email(email):
        raise HTTPException(409, "Email already registered")
    try:
        user = repo.create(email, hash_password(data.password))
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Email already registered") from error
    return UserRead.model_validate(user, from_attributes=True)


@router.post("/token", response_model=Tokens)
def token(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DbDep) -> Tokens:
    user = UserRepository(db).by_email(form.username)
    if not user or not user.password_hash or not user.is_active or len(form.password.encode()) > 72:
        raise unauthorized()
    if not verify_password(form.password, user.password_hash):
        raise unauthorized()
    return Tokens(access_token=create_token(user.id, user.role, "access"),
                  refresh_token=create_token(user.id, user.role, "refresh"))


@router.post("/refresh", response_model=AccessToken)
def refresh(data: RefreshRequest, db: DbDep) -> AccessToken:
    try:
        user_id, role = decode_token(data.refresh_token, "refresh")
    except ValueError as error:
        raise unauthorized() from error
    user = UserRepository(db).by_id(user_id)
    if user is None or not user.is_active or user.role != role:
        raise unauthorized()
    return AccessToken(access_token=create_token(user.id, user.role, "access"))


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser) -> UserRead:
    return UserRead.model_validate(user, from_attributes=True)
