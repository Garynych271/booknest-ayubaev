# BookNest API

Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, psycopg and PostgreSQL 17. [API contract](../docs/api-design.md): the Lab 7 book/author paths and response schemas remain; writes now require a librarian Bearer token. Lab 9 adds OAuth2/JWT auth, roles, owned loans and a return transaction.

Create **new, empty educational databases** for application and tests. Never run migrations or seed against an existing user database. Supply `DATABASE_URL`, stable `SECRET_KEY` and explicit `CORS_ORIGINS` via the environment or a local ignored `.env` ([example](.env.example)); do not commit credentials. In `backend/`:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r requirements-dev.txt
$env:DATABASE_URL = 'postgresql+psycopg://USER@127.0.0.1:5432/booknest_lab9'
$env:SECRET_KEY = & .\.venv312\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
$env:CORS_ORIGINS = '["http://localhost:5173","http://127.0.0.1:5173"]'
.\.venv312\Scripts\alembic.exe -c alembic.ini upgrade head
psql -h 127.0.0.1 -p 5432 -U USER -d booknest_lab9 -v ON_ERROR_STOP=1 -f ../db/seed.sql
.\.venv312\Scripts\python.exe -m uvicorn app.main:app --reload
```

Replace `USER`, host and port with your own connection values. Keep the same random `SECRET_KEY` across restarts while issued tokens must remain valid; the command above generates a new value for an initial local run. Use an already suitable Python 3.12 environment when available; `.venv312` avoids overwriting an older local `.venv`. The seed is one-time and only for an empty migrated DB. Its users have no passwords and cannot sign in. Migrations, not `Base.metadata.create_all()`, create the schema. Revision 003 adds `password_hash` and `role`; `alembic downgrade -1` and `upgrade head` were verified on an isolated test DB.

Register a member via `/api/v1/auth/register`. A librarian can only be provisioned by a trusted DB administrator after registration, for example `UPDATE users SET role='librarian' WHERE email='<registered-email>';` in psql; the public registration API rejects a `role` field. Sign in through `/api/v1/auth/token` (OAuth2 form data, `username` is e-mail), use the access Bearer token in Swagger Authorize, and send the refresh token to `/api/v1/auth/refresh`. Access lasts 20 minutes by default; refresh lasts 7 days. `ACCESS_TOKEN_SECONDS=30` is only for the documented local expiry demonstration.

For tests, create a **separate empty** `booknest_lab9_test`, set both `DATABASE_URL` and `TEST_DATABASE_URL` to its URL, run `alembic upgrade head`, then:

```powershell
.\.venv312\Scripts\ruff.exe check --no-cache app tests tools alembic
$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD = '1'
.\.venv312\Scripts\python.exe -m pytest -q -p no:cacheprovider
```

Restore `DATABASE_URL` to the application DB before serving it. Swagger UI: `http://127.0.0.1:8000/docs`; OpenAPI: `/openapi.json` and [export](openapi.json). Health remains `/health`. For Lab 9 live checks set `BOOKNEST_API_URL` to the local server and run `python tools/verify_auth_live.py` **only against a disposable educational DB**: it creates test users, books and loans. React needs `VITE_BOOKNEST_API_URL` set to that server; the actual Vite origin must be in `CORS_ORIGINS`. [Lab 9 results](../docs/lab9/README.md), [Practice 12](../docs/practices/practice-12.md). Local venvs and `.env` are ignored by Git.
