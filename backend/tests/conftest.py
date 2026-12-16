"""Isolated API fixtures; the outer transaction is rolled back after every test."""

import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.security import create_token
from app.db.models import User
from app.db.session import get_db
from app.main import app


@pytest.fixture
def db() -> Iterator[Session]:
    url = os.environ["TEST_DATABASE_URL"]
    if "_test" not in url.rsplit("/", 1)[-1]:
        raise RuntimeError("TEST_DATABASE_URL must point to an isolated *_test database")
    engine = create_engine(url)
    with engine.connect() as connection:
        transaction = connection.begin()
        try:
            with Session(bind=connection, join_transaction_mode="create_savepoint",
                         expire_on_commit=False) as session:
                yield session
        finally:
            transaction.rollback()
    engine.dispose()


@pytest.fixture
def librarian_token(db: Session) -> str:
    user = User(email="librarian-fixture@example.test", role="librarian")
    db.add(user)
    db.commit()
    return create_token(user.id, "librarian", "access")


@pytest.fixture
def member_token(db: Session) -> str:
    user = User(email="member-fixture@example.test", role="member")
    db.add(user)
    db.commit()
    return create_token(user.id, "member", "access")


@pytest.fixture
def client(db: Session, librarian_token: str) -> Iterator[TestClient]:
    connection = db.connection()

    def override_db() -> Iterator[Session]:
        with Session(bind=connection, join_transaction_mode="create_savepoint",
                     expire_on_commit=False) as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    try:
        with TestClient(app) as test_client:
            test_client.headers.update({"Authorization": f"Bearer {librarian_token}"})
            yield test_client
    finally:
        app.dependency_overrides.clear()
