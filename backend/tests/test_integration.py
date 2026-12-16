"""Contract and isolation checks for the integrated React client."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.dependencies import get_book_service
from app.main import app

BASE = "/api/v1"


def test_book_summary_and_correlated_errors(client: TestClient) -> None:
    author = client.post(f"{BASE}/authors", json={"name": "Integration Author"})
    assert author.status_code == 201
    payload = {"title": "Integration Book", "author_id": author.json()["id"],
               "genre": "scifi", "year": 2024, "isbn": "9781234567890",
               "summary": "Persisted on PostgreSQL", "total_copies": 1}
    created = client.post(f"{BASE}/books", json=payload)
    assert created.status_code == 201
    assert created.json()["summary"] == payload["summary"]
    assert created.headers["x-request-id"]
    duplicate = client.post(f"{BASE}/books", json=payload)
    assert duplicate.status_code == 409
    assert duplicate.json() == {"code": "conflict", "message": "ISBN уже существует",
                                "details": [{"loc": ["body", "isbn"], "msg": "ISBN уже существует",
                                             "type": "conflict"}],
                                "request_id": duplicate.headers["x-request-id"]}
    assert "Traceback" not in duplicate.text
    fetched = client.get(f"{BASE}/books/{created.json()['id']}")
    assert fetched.json()["summary"] == payload["summary"]


def test_unmatched_route_and_internal_error_are_correlated(client: TestClient) -> None:
    missing = client.get(f"{BASE}/not-a-route")
    assert missing.status_code == 404
    assert missing.json()["code"] == "not_found"
    assert missing.json()["request_id"] == missing.headers["x-request-id"]

    def fail():
        raise RuntimeError("private diagnostic marker")

    app.dependency_overrides[get_book_service] = fail
    try:
        broken = client.get(f"{BASE}/books")
    finally:
        app.dependency_overrides.pop(get_book_service, None)
    assert broken.status_code == 500
    assert broken.json() == {"code": "internal_error", "message": "Сервис временно недоступен.",
                             "details": [], "request_id": broken.headers["x-request-id"]}
    assert "private diagnostic marker" not in broken.text


@pytest.mark.parametrize("role,operation,expected", [
    ("guest", "create", 401), ("member", "create", 403), ("librarian", "create", 201),
    ("guest", "read", 200), ("member", "read", 200), ("librarian", "read", 200),
])
def test_permissions_six_cases(client: TestClient, member_token: str, librarian_token: str,
                               role: str, operation: str, expected: int) -> None:
    headers = {"Authorization": ""} if role == "guest" else {
        "Authorization": f"Bearer {member_token if role == 'member' else librarian_token}"
    }
    if operation == "read":
        response = client.get(f"{BASE}/books", headers=headers)
    else:
        author = client.post(f"{BASE}/authors", json={"name": "Role Test"})
        response = client.post(f"{BASE}/books", headers=headers, json={
            "title": "Role Book", "author_id": author.json()["id"], "genre": "cs",
            "year": 2024, "isbn": "9781234567890"})
    assert response.status_code == expected


def test_loan_conflict_keeps_one_active_copy(client: TestClient, member_token: str) -> None:
    author = client.post(f"{BASE}/authors", json={"name": "Loan Author"}).json()
    book = client.post(f"{BASE}/books", json={"title": "Last Copy", "author_id": author["id"],
        "genre": "cs", "year": 2024, "isbn": "9781234567890", "total_copies": 1}).json()
    headers = {"Authorization": f"Bearer {member_token}"}
    data = {"book_id": book["id"], "due_at": (datetime.now(UTC) + timedelta(days=7)).isoformat()}
    first = client.post(f"{BASE}/loans", json=data, headers=headers)
    second = client.post(f"{BASE}/loans", json=data, headers=headers)
    assert first.status_code == 201 and second.status_code == 409
    assert second.json()["code"] == "conflict"
    returned = client.post(f"{BASE}/loans/{first.json()['id']}/return", headers=headers)
    assert returned.status_code == 200 and returned.json()["returned_at"]
    assert client.get(f"{BASE}/books/{book['id']}").json()["available_copies"] == 1
