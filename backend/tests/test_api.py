import json
import logging
import os
from base64 import urlsafe_b64encode
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.core.security import create_token, settings
from app.db.session import get_db
from app.main import app

BASE = "/api/v1"


@pytest.fixture
def client() -> TestClient:
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    with engine.connect() as connection:
        transaction = connection.begin()
        librarian_id = connection.scalar(text("INSERT INTO users (email, role) "
            "VALUES ('librarian-fixture@example.test', 'librarian') RETURNING id"))

        def override_db():
            with Session(bind=connection, join_transaction_mode="create_savepoint",
                         expire_on_commit=False) as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        try:
            with TestClient(app) as test_client:
                librarian_token = create_token(librarian_id, "librarian", "access")
                test_client.headers.update({"Authorization": f"Bearer {librarian_token}"})
                yield test_client
        finally:
            app.dependency_overrides.clear()
            transaction.rollback()
    engine.dispose()


def author(client: TestClient, name: str = "Ada Lovelace") -> dict:
    response = client.post(f"{BASE}/authors", json={"name": name})
    assert response.status_code == 201
    return response.json()


def book(client: TestClient, author_id: int, isbn: str = "9780571311571",
         title: str = "Solaris", genre: str = "scifi", year: int = 1961,
         available_copies: int = 2) -> dict:
    response = client.post(f"{BASE}/books", json={"title": title, "author_id": author_id,
        "genre": genre, "year": year, "isbn": isbn, "total_copies": 2,
        "available_copies": available_copies})
    assert response.status_code == 201
    return response.json()


def test_health_and_openapi(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    schema = client.get("/openapi.json")
    assert schema.status_code == 200
    assert f"{BASE}/authors/{{author_id}}/books" in schema.json()["paths"]
    assert client.get("/docs").status_code == 200


def test_request_logging(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        assert client.get("/health").status_code == 200
    assert any("GET /health 200" in record.message for record in caplog.records)


def test_author_crud_and_204_body(client: TestClient) -> None:
    created = author(client)
    author_id = created["id"]
    assert client.get(f"{BASE}/authors/{author_id}").json()["name"] == "Ada Lovelace"
    updated = client.patch(f"{BASE}/authors/{author_id}", json={"bio": "Mathematician"})
    assert updated.status_code == 200
    assert updated.json()["bio"] == "Mathematician"
    deleted = client.delete(f"{BASE}/authors/{author_id}")
    assert deleted.status_code == 204 and deleted.content == b""
    assert client.get(f"{BASE}/authors/{author_id}").status_code == 404
    assert client.delete(f"{BASE}/authors/{author_id}").status_code == 404


def test_author_search_sort_and_pagination(client: TestClient) -> None:
    author(client, "Zed")
    author(client, "Amy")
    author(client, "Abe")
    page = client.get(f"{BASE}/authors", params={"q": "a", "sort": "-name,id",
                                                   "page": 2, "size": 1})
    assert page.status_code == 200
    assert page.json()["total"] == 2
    assert page.json()["items"][0]["name"] == "Abe"
    assert client.get(f"{BASE}/authors", params={"page": 0}).status_code == 422
    assert client.get(f"{BASE}/authors", params={"size": 101}).status_code == 422
    assert client.get(f"{BASE}/authors", params={"sort": "invalid"}).status_code == 422
    assert client.get(f"{BASE}/authors", params={"q": "%"}).json()["total"] == 0


def test_author_validation(client: TestClient) -> None:
    assert client.post(f"{BASE}/authors", json={"name": "   "}).status_code == 422
    created = author(client)
    assert client.patch(f"{BASE}/authors/{created['id']}",
                        json={"name": None}).status_code == 422


def test_book_crud_and_author_books(client: TestClient) -> None:
    created_author = author(client)
    created = book(client, created_author["id"])
    book_id = created["id"]
    assert created["author"]["id"] == created_author["id"]
    assert client.get(f"{BASE}/books/{book_id}").json()["title"] == "Solaris"
    linked = client.get(f"{BASE}/authors/{created_author['id']}/books")
    assert linked.status_code == 200 and linked.json()["total"] == 1
    updated = client.patch(f"{BASE}/books/{book_id}", json={"available_copies": 0})
    assert updated.status_code == 200 and updated.json()["available_copies"] == 0
    deleted = client.delete(f"{BASE}/books/{book_id}")
    assert deleted.status_code == 204 and deleted.content == b""
    assert client.get(f"{BASE}/books/{book_id}").status_code == 404
    assert client.delete(f"{BASE}/books/{book_id}").status_code == 404


def test_book_search_filters_sort_and_pagination(client: TestClient) -> None:
    ada = author(client, "Ada")
    bob = author(client, "Bob")
    book(client, ada["id"], "9780571311571", "Alpha", "cs", 2000, 2)
    book(client, bob["id"], "9780571311572", "Beta", "scifi", 1990, 0)
    book(client, bob["id"], "9780571311573", "Gamma", "cs", 2010, 1)
    assert client.get(f"{BASE}/books", params={"q": "bob"}).json()["total"] == 2
    assert client.get(f"{BASE}/books", params={"genre": "cs"}).json()["total"] == 2
    assert client.get(f"{BASE}/books", params={"available_only": "true"}).json()["total"] == 2
    page = client.get(f"{BASE}/books", params={"sort": "-year,title", "page": 2,
                                                 "size": 1}).json()
    assert page["total"] == 3 and page["items"][0]["title"] == "Alpha"
    assert client.get(f"{BASE}/books", params={"sort": "bogus"}).status_code == 422
    assert client.get(f"{BASE}/books", params={"genre": "bogus"}).status_code == 422
    assert client.get(f"{BASE}/books", params={"q": "%"}).json()["total"] == 0


def test_duplicate_isbn_and_missing_author(client: TestClient) -> None:
    created_author = author(client)
    first = book(client, created_author["id"])
    payload = {"title": "Other", "author_id": created_author["id"], "genre": "scifi",
               "year": 2000, "isbn": "9780571311571"}
    duplicate = client.post(f"{BASE}/books", json=payload)
    assert duplicate.status_code == 409 and isinstance(duplicate.json()["detail"], list)
    assert duplicate.json()["detail"][0]["loc"] == ["body", "isbn"]
    missing = client.post(f"{BASE}/books", json={**payload, "author_id": 999,
                                                "isbn": "9780571311572"})
    assert missing.status_code == 404
    assert missing.json()["detail"][0]["loc"] == ["body", "author_id"]
    other = book(client, created_author["id"], "9780571311572")
    assert client.patch(f"{BASE}/books/{other['id']}",
                        json={"isbn": first["isbn"]}).status_code == 409


def test_validation_and_patch_invariants(client: TestClient) -> None:
    created_author = author(client)
    payload = {"title": "  ", "author_id": created_author["id"], "genre": "cs",
               "year": 2000, "isbn": "bad"}
    invalid = client.post(f"{BASE}/books", json=payload)
    assert invalid.status_code == 422
    assert isinstance(invalid.json()["detail"], list)
    created = book(client, created_author["id"])
    assert client.patch(f"{BASE}/books/{created['id']}",
                        json={"available_copies": 3}).status_code == 422
    assert client.patch(f"{BASE}/books/{created['id']}",
                        json={"title": None}).status_code == 422
    assert client.get(f"{BASE}/books/not-an-id").status_code == 422


def test_author_delete_conflict(client: TestClient) -> None:
    created_author = author(client)
    book(client, created_author["id"])
    assert client.delete(f"{BASE}/authors/{created_author['id']}").status_code == 409
    assert client.get(f"{BASE}/authors/{created_author['id']}").status_code == 200
    assert client.get(f"{BASE}/authors/999/books").status_code == 404


def member_token(client: TestClient, email: str = "member@booknest.dev") -> str:
    response = client.post(f"{BASE}/auth/register", json={"email": email,
                            "password": "MemberPass123"})
    assert response.status_code == 201
    return create_token(response.json()["id"], "member", "access")


def test_registration_login_refresh_and_me(client: TestClient) -> None:
    registered = client.post(f"{BASE}/auth/register", json={"email": "New@Booknest.dev",
                             "password": "SafePass123", "role": "librarian"})
    assert registered.status_code == 422
    registered = client.post(f"{BASE}/auth/register", json={"email": "New@Booknest.dev",
                             "password": "SafePass123"})
    assert registered.status_code == 201
    assert registered.json()["role"] == "member"
    assert "password_hash" not in registered.json()
    assert registered.json()["email"] == "new@booknest.dev"
    assert client.post(f"{BASE}/auth/register", json={"email": "new@booknest.dev",
                                                     "password": "SafePass123"}).status_code == 409
    assert client.post(f"{BASE}/auth/register", json={"email": "bad@booknest.dev",
                                                     "password": "onlyletters"}).status_code == 422
    bad_user = client.post(f"{BASE}/auth/token", data={"username": "missing@booknest.dev",
                                                      "password": "SafePass123"})
    bad_pass = client.post(f"{BASE}/auth/token", data={"username": "new@booknest.dev",
                                                      "password": "WrongPass123"})
    assert bad_user.status_code == bad_pass.status_code == 401
    assert bad_user.json() == bad_pass.json()
    assert bad_user.headers["www-authenticate"] == "Bearer"
    signed = client.post(f"{BASE}/auth/token", data={"username": "new@booknest.dev",
                                                    "password": "SafePass123"})
    assert signed.status_code == 200
    tokens = signed.json()
    assert tokens["token_type"] == "bearer"
    claims = jwt.get_unverified_claims(tokens["access_token"])
    assert set(claims) == {"sub", "role", "iat", "exp", "type"}
    assert claims["type"] == "access" and claims["role"] == "member"
    assert jwt.get_unverified_header(tokens["access_token"])["alg"] == "HS256"
    assert client.get(f"{BASE}/auth/me", headers={"Authorization":
                f"Bearer {tokens['access_token']}"}).json()["email"] == "new@booknest.dev"
    assert client.get(f"{BASE}/auth/me", headers={"Authorization":
                f"Bearer {tokens['refresh_token']}"}).status_code == 401
    refreshed = client.post(f"{BASE}/auth/refresh", json={"refresh_token":
                                                                tokens["refresh_token"]})
    assert refreshed.status_code == 200 and "access_token" in refreshed.json()
    wrong_type = client.post(f"{BASE}/auth/refresh",
                             json={"refresh_token": tokens["access_token"]})
    assert wrong_type.status_code == 401
    encoded = urlsafe_b64encode(json.dumps({**claims, "role": "librarian"}).encode())
    encoded = encoded.decode().rstrip("=")
    header, _, signature = tokens["access_token"].split(".")
    assert client.get(f"{BASE}/auth/me", headers={"Authorization":
                f"Bearer {header}.{encoded}.{signature}"}).status_code == 401
    expired = jwt.encode({**claims, "iat": datetime.now(UTC) - timedelta(minutes=2),
                          "exp": datetime.now(UTC) - timedelta(minutes=1)},
                         settings().secret_key, algorithm="HS256")
    assert client.get(f"{BASE}/auth/me", headers={"Authorization":
                f"Bearer {expired}"}).status_code == 401


@pytest.mark.parametrize("role, expected", [("guest", 401), ("member", 403),
                                             ("librarian", 201)])
@pytest.mark.parametrize("resource", ["author", "book"])
def test_catalog_create_permissions(client: TestClient, role: str, expected: int,
                                    resource: str) -> None:
    headers = {"Authorization": ""} if role == "guest" else (
        {"Authorization": f"Bearer {member_token(client)}"} if role == "member" else {})
    if resource == "author":
        path, data = f"{BASE}/authors", {"name": "Rights test"}
    else:
        path, data = f"{BASE}/books", {"title": "Rights test", "author_id": author(client)["id"],
                                        "genre": "cs", "year": 2020, "isbn": "9780571311571"}
    assert client.post(path, json=data, headers=headers).status_code == expected


@pytest.mark.parametrize("role, expected", [("guest", 401), ("member", 403),
                                             ("librarian", 200)])
@pytest.mark.parametrize("resource", ["author", "book"])
def test_catalog_update_permissions(client: TestClient, role: str, expected: int,
                                    resource: str) -> None:
    headers = {"Authorization": ""} if role == "guest" else (
        {"Authorization": f"Bearer {member_token(client)}"} if role == "member" else {})
    author_id = author(client)["id"]
    path = (f"{BASE}/authors/{author_id}" if resource == "author" else
            f"{BASE}/books/{book(client, author_id)['id']}")
    assert client.patch(path, json={"title" if resource == "book" else "name": "Changed"},
                        headers=headers).status_code == expected


@pytest.mark.parametrize("role, expected", [("guest", 401), ("member", 403),
                                             ("librarian", 204)])
@pytest.mark.parametrize("resource", ["author", "book"])
def test_catalog_delete_permissions(client: TestClient, role: str, expected: int,
                                    resource: str) -> None:
    headers = {"Authorization": ""} if role == "guest" else (
        {"Authorization": f"Bearer {member_token(client)}"} if role == "member" else {})
    author_id = author(client)["id"]
    path = (f"{BASE}/authors/{author_id}" if resource == "author" else
            f"{BASE}/books/{book(client, author_id)['id']}")
    assert client.delete(path, headers=headers).status_code == expected


def test_cors_and_loan_ownership(client: TestClient) -> None:
    allowed = client.options(f"{BASE}/auth/token", headers={"Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization"})
    denied = client.options(f"{BASE}/auth/token", headers={"Origin": "http://evil.example",
        "Access-Control-Request-Method": "POST"})
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert denied.status_code == 400 and "access-control-allow-origin" not in denied.headers
    first = member_token(client, "first@booknest.dev")
    second = member_token(client, "second@booknest.dev")
    created = book(client, author(client)["id"])
    due = (datetime.now(UTC) + timedelta(days=7)).isoformat()
    first_headers = {"Authorization": f"Bearer {first}"}
    second_headers = {"Authorization": f"Bearer {second}"}
    assert client.post(f"{BASE}/loans", json={"book_id": created["id"], "due_at": due,
                   "user_id": 1}, headers=first_headers).status_code == 422
    issued = client.post(f"{BASE}/loans", json={"book_id": created["id"],
                                                  "due_at": due}, headers=first_headers)
    assert issued.status_code == 201
    loan_id = issued.json()["id"]
    assert client.get(f"{BASE}/loans/{loan_id}", headers=second_headers).status_code == 404
    assert client.get(f"{BASE}/loans/{loan_id}", headers=first_headers).status_code == 200
    assert client.get(f"{BASE}/loans", headers=first_headers).status_code == 403
    assert client.get(f"{BASE}/loans").json()["total"] == 1
    assert client.post(f"{BASE}/loans/{loan_id}/return", headers=second_headers).status_code == 404
    assert client.post(f"{BASE}/loans/{loan_id}/return", headers=first_headers).status_code == 200
    assert client.post(f"{BASE}/loans/{loan_id}/return", headers=first_headers).status_code == 409


def test_search_treats_sql_injection_text_as_data(client: TestClient) -> None:
    book(client, author(client)["id"])
    response = client.get(f"{BASE}/books", params={"q": "' OR 1=1 --"})
    assert response.status_code == 200 and response.json()["total"] == 0
