"""Exercise the PostgreSQL-backed API over a real local HTTP connection."""

import json
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx

BASE = os.environ.get("BOOKNEST_URL", "http://127.0.0.1:8011")
OUTPUT = Path(__file__).resolve().parents[2] / "docs/lab8b/live-http.json"


def main() -> None:
    records = []
    token = uuid4().hex[:10]
    isbn = f"{uuid4().int % 10**13:013d}"

    with httpx.Client(base_url=BASE, timeout=10) as client:

        def check(name: str, method: str, path: str, expected: int,
                  body: dict | None = None) -> dict | None:
            response = client.request(method, path, json=body)
            try:
                data = response.json()
            except ValueError:
                data = None
            records.append({"scenario": name, "method": method, "path": path,
                            "expected": expected, "actual": response.status_code,
                            "response": data})
            assert response.status_code == expected, f"{name}: {response.status_code} != {expected}"
            return data

        check("health", "GET", "/health", 200)
        check("seeded catalog", "GET", "/api/v1/books?size=2", 200)
        check("filtered catalog", "GET", "/api/v1/books?genre=scifi&sort=-year", 200)
        author = check("create author", "POST", "/api/v1/authors", 201,
                       {"name": f"Live Author {token}"})
        payload = {"title": f"Live Book {token}", "author_id": author["id"],
                   "genre": "scifi", "year": 2021, "isbn": isbn, "total_copies": 1}
        book = check("create book", "POST", "/api/v1/books", 201, payload)
        check("duplicate ISBN", "POST", "/api/v1/books", 409, payload)
        check("author books", "GET", f"/api/v1/authors/{author['id']}/books", 200)
        check("patch book", "PATCH", f"/api/v1/books/{book['id']}", 200,
              {"title": f"Live Book Revised {token}"})
        check("invalid pagination", "GET", "/api/v1/books?page=0", 422)
        check("missing book", "GET", "/api/v1/books/999999", 404)
        due = (datetime.now(UTC) + timedelta(days=14)).isoformat()
        loan = {"book_id": book["id"], "user_id": 1, "due_at": due}
        check("issue book", "POST", "/api/v1/loans", 201, loan)
        check("last copy conflict", "POST", "/api/v1/loans", 409, loan)
        check("post-issue availability", "GET", f"/api/v1/books/{book['id']}", 200)
        check("delete loaned book conflict", "DELETE", f"/api/v1/books/{book['id']}", 409)
        check("author delete conflict", "DELETE", f"/api/v1/authors/{author['id']}", 409)
        check("openapi", "GET", "/openapi.json", 200)

    OUTPUT.write_text(json.dumps({"measured_at_utc": datetime.now(UTC).isoformat(),
                                  "base_url": BASE, "book_id": book["id"],
                                  "records": records}, ensure_ascii=False, indent=2),
                      encoding="utf-8")
    print(f"{len(records)} live HTTP scenarios passed; book_id={book['id']}")


if __name__ == "__main__":
    main()
