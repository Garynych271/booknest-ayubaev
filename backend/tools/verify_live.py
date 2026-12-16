"""Exercise a running BookNest API over HTTP and save actual responses."""

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

import httpx

BASE = "http://127.0.0.1:8000"
OUTPUT = Path(__file__).resolve().parents[2] / "docs/lab7/live-http-results.json"


def main() -> None:
    results: list[dict] = []
    with httpx.Client(base_url=BASE, timeout=10) as client:
        def check(name: str, method: str, path: str, expected: int,
                  body: dict | None = None) -> dict | None:
            response = client.request(method, path, json=body)
            try:
                data = response.json()
            except ValueError:
                data = None
            results.append({"scenario": name, "method": method, "path": path,
                            "expected": expected, "actual": response.status_code,
                            "response": data})
            assert response.status_code == expected, f"{name}: {response.status_code} != {expected}"
            return data

        check("health", "GET", "/health", 200)
        created_author = check("create author", "POST", "/api/v1/authors", 201,
                               {"name": "Stanislaw Lem"})
        author_id = created_author["id"]
        payload = {"title": "Solaris", "author_id": author_id, "genre": "scifi",
                   "year": 1961, "isbn": "9780571311571", "total_copies": 2}
        created_book = check("create book", "POST", "/api/v1/books", 201, payload)
        book_id = created_book["id"]
        check("duplicate ISBN", "POST", "/api/v1/books", 409, payload)
        check("validation error", "POST", "/api/v1/books", 422,
              {**payload, "isbn": "bad", "title": "   "})
        check("filtered page", "GET", "/api/v1/books?genre=scifi&page=1&size=1", 200)
        check("author books", "GET", f"/api/v1/authors/{author_id}/books", 200)
        check("patch book", "PATCH", f"/api/v1/books/{book_id}", 200,
              {"available_copies": 0})
        check("author delete conflict", "DELETE", f"/api/v1/authors/{author_id}", 409)
        check("book delete", "DELETE", f"/api/v1/books/{book_id}", 204)
        check("book missing", "GET", f"/api/v1/books/{book_id}", 404)
        check("author delete", "DELETE", f"/api/v1/authors/{author_id}", 204)
        check("author missing", "GET", f"/api/v1/authors/{author_id}", 404)
        check("invalid pagination", "GET", "/api/v1/books?page=0", 422)
        schema = client.get("/openapi.json")
        results.append({"scenario": "OpenAPI", "method": "GET", "path": "/openapi.json",
                        "expected": 200, "actual": schema.status_code,
                        "path_count": len(schema.json()["paths"])})
        assert schema.status_code == 200

    OUTPUT.write_text(json.dumps({"measured_at_utc": datetime.now(UTC).isoformat(),
                                  "base_url": BASE, "python": sys.version,
                                  "results": results}, ensure_ascii=False, indent=2),
                      encoding="utf-8")
    print(f"{len(results)} live HTTP scenarios passed; saved {OUTPUT}")


if __name__ == "__main__":
    main()
