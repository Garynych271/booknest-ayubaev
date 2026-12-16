# BookNest API

Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, psycopg and PostgreSQL 17. [API contract](../docs/api-design.md): book/author writes require a librarian Bearer token; loans are owned by the current user. Lab 10 adds optional book summary, a single error envelope and `X-Request-ID`.

Create **new, empty educational databases** for application and tests. Never run migrations or seed against an existing user database. Copy [`.env.example`](.env.example) to an ignored `.env`; set `DATABASE_URL`, `TEST_DATABASE_URL`, a stable random `SECRET_KEY` of at least 32 characters and explicit `CORS_ORIGINS`. The example URLs and credentials are placeholders. On Windows without a registered `py -3.12` launcher, use the full path to your Python 3.12 executable for the venv command. In `backend/`:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv312\Scripts\alembic.exe -c alembic.ini upgrade head
psql -d booknest -v ON_ERROR_STOP=1 -f ../db/seed.sql
.\.venv312\Scripts\python.exe -m uvicorn app.main:app
```

Use the actual database name/connection details from your local `.env` in the `psql` command. Seed only once on an empty migrated DB. Its users have no passwords and cannot sign in. Migrations, not `Base.metadata.create_all()`, create the schema. Keep the same `SECRET_KEY` across restarts while issued tokens should remain valid.

Register a member via `/api/v1/auth/register`. A librarian can only be provisioned by a trusted DB administrator after registration, for example `UPDATE users SET role='librarian' WHERE email='<registered-email>';` in psql; the public registration API rejects a `role` field. Sign in through `/api/v1/auth/token` (OAuth2 form data, `username` is e-mail), use the access Bearer token in Swagger Authorize, and send the refresh token to `/api/v1/auth/refresh`. Access lasts 20 minutes by default; refresh lasts 7 days. `ACCESS_TOKEN_SECONDS=30` is only for the documented local expiry demonstration.

For tests, create a **separate empty** database named with `_test` (for example `booknest_test`), set both `DATABASE_URL` and `TEST_DATABASE_URL` to its URL, run `alembic upgrade head`, then:

```powershell
.\.venv312\Scripts\ruff.exe check --no-cache app tests tools alembic
$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD = '1'
.\.venv312\Scripts\python.exe -m pytest -q -p no:cacheprovider
```

Restore `DATABASE_URL` to the application DB before serving it. Swagger UI is at `/docs`; OpenAPI at `/openapi.json`. Health remains `/health`. React uses Vite proxy: set `VITE_API_TARGET` in `booknest-web/.env` to the API origin and keep `VITE_API_BASE_URL=/api/v1`. Tests use an independent database and transaction rollback; the concurrent-loan test uses separate sessions and cleans its own rows. [Lab 10 results](../docs/lab10/README.md), [Practice 13](../docs/practices/practice-13.md). Local venvs and `.env` are ignored by Git.
