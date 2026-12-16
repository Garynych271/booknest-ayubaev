# BookNest API

Python 3.12, FastAPI, Pydantic v2 and Uvicorn. API contract: [`docs/api-design.md`](../docs/api-design.md). Data is kept in memory and reset on server restart.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\ruff.exe check --no-cache .
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Swagger UI: `http://127.0.0.1:8000/docs`; OpenAPI: `/openapi.json` and the exported [`openapi.json`](openapi.json). Books and authors are available under `/api/v1`, health at `/health`. Run `python tools/verify_live.py` against the local server for live HTTP checks. Results, collection and screenshots: [`docs/lab7/README.md`](../docs/lab7/README.md).

No database, authentication or frontend integration is included in Lab 7. The local `.venv` is ignored by Git. If `py -3.12` is not installed, use a Python 3.12 interpreter directly or `uv python install 3.12` first.
