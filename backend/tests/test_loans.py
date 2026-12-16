import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app.core.security import create_token
from app.main import app


def test_loan_validation_and_concurrent_last_copy() -> None:
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    token = uuid4().hex[:10]
    isbn = f"{uuid4().int % 10**13:013d}"
    with TestClient(app) as client:
        with engine.begin() as connection:
            librarian_id = connection.scalar(text("INSERT INTO users (email, role) "
                "VALUES (:email, 'librarian') RETURNING id"),
                {"email": f"librarian-{token}@example.test"})
        client.headers.update({"Authorization":
                               f"Bearer {create_token(librarian_id, 'librarian', 'access')}"})
        author = client.post("/api/v1/authors", json={"name": f"Loan Test {token}"}).json()
        book_response = client.post(
            "/api/v1/books",
            json={
                "title": f"Last copy {token}",
                "author_id": author["id"],
                "genre": "scifi",
                "year": 2020,
                "isbn": isbn,
                "total_copies": 1,
            },
        )
        assert book_response.status_code == 201
        book_id = book_response.json()["id"]
        with engine.begin() as connection:
            user_id = connection.scalar(
                text("INSERT INTO users (email) VALUES (:email) RETURNING id"),
                {"email": f"loan-{token}@example.test"},
            )
        member_header = {"Authorization": f"Bearer {create_token(user_id, 'member', 'access')}"}

        due_at = (datetime.now(UTC) + timedelta(days=14)).isoformat()
        payload = {"book_id": book_id, "due_at": due_at}
        try:
            assert (
                client.post("/api/v1/loans", json={**payload, "user_id": 999999},
                            headers=member_header).status_code == 422
            )
            assert (
                client.post("/api/v1/loans", json={**payload, "book_id": 999999},
                            headers=member_header).status_code == 404
            )
            assert (
                client.post(
                    "/api/v1/loans",
                    json={**payload, "due_at": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
                    headers=member_header,
                ).status_code
                == 422
            )

            barrier = Barrier(2)

            def issue() -> int:
                barrier.wait(timeout=5)
                with TestClient(app) as parallel_client:
                    return parallel_client.post("/api/v1/loans", json=payload,
                                                headers=member_header).status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                statuses = sorted(pool.map(lambda _: issue(), range(2)))
            assert statuses == [201, 409]
            with engine.connect() as connection:
                available = connection.scalar(
                    text("SELECT available_copies FROM books WHERE id=:id"), {"id": book_id}
                )
                loans = connection.scalar(
                    text("SELECT count(*) FROM loans WHERE book_id=:id"), {"id": book_id}
                )
            assert (available, loans) == (0, 1)
        finally:
            with engine.begin() as connection:
                connection.execute(text("DELETE FROM loans WHERE book_id=:id"), {"id": book_id})
                connection.execute(text("DELETE FROM books WHERE id=:id"), {"id": book_id})
                connection.execute(text("DELETE FROM authors WHERE id=:id"), {"id": author["id"]})
                connection.execute(text("DELETE FROM users WHERE id=:id"), {"id": user_id})
                connection.execute(text("DELETE FROM users WHERE id=:id"), {"id": librarian_id})
    engine.dispose()
