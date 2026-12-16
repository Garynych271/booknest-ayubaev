from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from app.core.dependencies import DbDep
from app.core.security import decode_token
from app.db.models import Loan, User
from app.repositories.users import UserRepository

bearer = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")


def unauthorized() -> HTTPException:
    return HTTPException(401, "Invalid credentials", headers={"WWW-Authenticate": "Bearer"})


def get_current_user(token: Annotated[str, Depends(bearer)], db: DbDep) -> User:
    try:
        user_id, role = decode_token(token, "access")
    except ValueError as error:
        raise unauthorized() from error
    user = UserRepository(db).by_id(user_id)
    if user is None or not user.is_active or user.role != role:
        raise unauthorized()
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(role: str) -> Callable:
    def check(user: CurrentUser) -> User:
        if user.role != role:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return check


def get_owned_loan(loan_id: int, user: CurrentUser, db: DbDep) -> Loan:
    loan = db.get(Loan, loan_id)
    if loan is None or (user.role != "librarian" and loan.user_id != user.id):
        raise HTTPException(404, "Loan not found")
    return loan


OwnedLoan = Annotated[Loan, Depends(get_owned_loan)]
