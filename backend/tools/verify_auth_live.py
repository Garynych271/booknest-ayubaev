"""Exercise the isolated Lab 9 API and save redacted, real HTTP evidence."""

import json
import os
import secrets
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.models import User
from app.db.session import get_engine

base = os.environ.get("BOOKNEST_API_URL", "http://127.0.0.1:8012") + "/api/v1"
suffix = secrets.token_hex(4)
password = "Pw9" + secrets.token_urlsafe(18)
email_a = f"lab9-a-{suffix}@booknest.dev"
email_b = f"lab9-b-{suffix}@booknest.dev"
email_lib = f"lab9-lib-{suffix}@booknest.dev"
results: dict[str, object] = {"api": base, "database": "isolated booknest_lab9", "cases": {}}
cases: dict[str, int] = results["cases"]


def record(name: str, response: httpx.Response, expected: int) -> None:
    cases[name] = response.status_code
    if response.status_code != expected:
        raise AssertionError(f"{name}: expected {expected}, got {response.status_code}")


with Session(get_engine()) as db:
    db.add(User(email=email_lib, password_hash=hash_password(password),
                role="librarian", is_active=True))
    db.commit()

with httpx.Client(timeout=20) as client:
    def post(path: str, **kwargs) -> httpx.Response:
        return client.post(base + path, **kwargs)

    def get(path: str, **kwargs) -> httpx.Response:
        return client.get(base + path, **kwargs)

    record("register_role_injection", post("/auth/register", json={"email": email_a,
           "password": password, "role": "librarian"}), 422)
    record("register_member", post("/auth/register", json={"email": email_a,
           "password": password}), 201)
    record("register_second_member", post("/auth/register", json={"email": email_b,
           "password": password}), 201)
    record("duplicate_email", post("/auth/register", json={"email": email_a,
           "password": password}), 409)
    record("weak_password", post("/auth/register", json={"email": f"bad-{suffix}@booknest.dev",
           "password": "onlyletters"}), 422)
    wrong = post("/auth/token", data={"username": email_a, "password": "wrong-password"})
    record("wrong_password", wrong, 401)
    unknown = post("/auth/token", data={"username": "absent@booknest.dev", "password": password})
    record("unknown_user", unknown, 401)
    results["uniform_login_error"] = wrong.json() == unknown.json()
    def login(email: str) -> dict:
        response = post("/auth/token", data={"username": email, "password": password})
        record("login_" + email.split("-")[1], response, 200)
        return response.json()

    member_a, member_b, librarian = login(email_a), login(email_b), login(email_lib)
    auth_a = {"Authorization": f"Bearer {member_a['access_token']}"}
    auth_b = {"Authorization": f"Bearer {member_b['access_token']}"}
    auth_lib = {"Authorization": f"Bearer {librarian['access_token']}"}
    record("me", get("/auth/me", headers=auth_a), 200)
    record("me_without_token", get("/auth/me"), 401)
    record("member_create_author", post("/authors", json={"name": "Forbidden"},
                                        headers=auth_a), 403)
    created_author = post("/authors", json={"name": "Lab9 author " + suffix},
                          headers=auth_lib)
    record("librarian_create_author", created_author, 201)
    author_id = created_author.json()["id"]
    book = post("/books", json={"title": "Lab9 evidence " + suffix,
                "author_id": author_id, "genre": "cs", "year": 2026,
                "isbn": f"978{int(suffix, 16):010d}"[-13:], "total_copies": 1},
                headers=auth_lib)
    record("librarian_create_book", book, 201)
    book_id = book.json()["id"]
    due = (datetime.now(UTC) + timedelta(days=14)).isoformat()
    record("spoofed_user_id", post("/loans", json={"book_id": book_id,
           "user_id": 999, "due_at": due}, headers=auth_a), 422)
    issued = post("/loans", json={"book_id": book_id, "due_at": due}, headers=auth_a)
    record("member_issue_own", issued, 201)
    loan_id = issued.json()["id"]
    record("second_member_conflict", post("/loans", json={"book_id": book_id,
           "due_at": due}, headers=auth_b), 409)
    record("foreign_loan", get(f"/loans/{loan_id}", headers=auth_b), 404)
    record("own_loan", get(f"/loans/{loan_id}", headers=auth_a), 200)
    record("member_list_loans", get("/loans", headers=auth_a), 403)
    record("librarian_list_loans", get("/loans", headers=auth_lib), 200)
    record("foreign_return", post(f"/loans/{loan_id}/return", headers=auth_b), 404)
    record("own_return", post(f"/loans/{loan_id}/return", headers=auth_a), 200)
    record("repeat_return", post(f"/loans/{loan_id}/return", headers=auth_a), 409)
    record("refresh", post("/auth/refresh", json={"refresh_token":
                                               member_a["refresh_token"]}), 200)
    record("wrong_refresh_type", post("/auth/refresh", json={"refresh_token":
                                               member_a["access_token"]}), 401)
    record("sql_injection_literal", get("/books", params={"q": "' OR 1=1 --"}), 200)
    record("bad_cors_preflight", client.options(base + "/auth/token", headers={
        "Origin": "http://evil.example", "Access-Control-Request-Method": "POST"}), 400)
    if os.environ.get("BOOKNEST_VERIFY_EXPIRY") == "1":
        time.sleep(32)
        record("expired_access", get("/auth/me", headers=auth_a), 401)
        new_access = post("/auth/refresh", json={"refresh_token": member_a["refresh_token"]})
        record("refresh_after_expiry", new_access, 200)
        record("me_after_refresh", get("/auth/me", headers={"Authorization":
               f"Bearer {new_access.json()['access_token']}"}), 200)

results["case_count"] = len(cases)
output = Path(__file__).resolve().parents[2] / "docs/lab9/live-http.json"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"{len(cases)} real HTTP cases passed; redacted evidence: {output}")
