# BookNest API

Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, psycopg and PostgreSQL 17. [API contract](../docs/api-design.md): all Lab 7 book/author paths, schemas and HTTP statuses remain; data now persists in PostgreSQL. The new transaction is `POST /api/v1/loans`.

Create **new, empty educational databases** for application and tests. Never run migrations or seed against an existing user database. Supply `DATABASE_URL` via the environment or a local ignored `.env` ([example](.env.example)); do not commit credentials. In `backend/`:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r requirements-dev.txt
$env:DATABASE_URL = 'postgresql+psycopg://USER@127.0.0.1:5432/booknest_lab8b'
.\.venv312\Scripts\alembic.exe -c alembic.ini upgrade head
psql -h 127.0.0.1 -p 5432 -U USER -d booknest_lab8b -v ON_ERROR_STOP=1 -f ../db/seed.sql
.\.venv312\Scripts\python.exe -m uvicorn app.main:app --reload
```

Replace `USER`, host and port with your own connection values. Use an already suitable Python 3.12 environment when available; `.venv312` avoids overwriting an older local `.venv`. The seed is one-time and only for an empty migrated DB. Migrations, not `Base.metadata.create_all()`, create the schema. `alembic history`, `alembic downgrade -1`, `alembic upgrade head` demonstrate the reversible second revision.

For tests, create a **separate empty** `booknest_lab8b_test`, set both `DATABASE_URL` and `TEST_DATABASE_URL` to its URL, run `alembic upgrade head`, then:

```powershell
.\.venv312\Scripts\ruff.exe check --no-cache app tests tools alembic
$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD = '1'
.\.venv312\Scripts\python.exe -m pytest -q -p no:cacheprovider
```

Restore `DATABASE_URL` to the application DB before serving it. Swagger UI: `http://127.0.0.1:8000/docs`; OpenAPI: `/openapi.json` and [export](openapi.json). Health remains `/health`. To repeat live checks with the appropriate port, set `BOOKNEST_URL` and run `python tools/verify_pg_live.py`. [Lab 8B results](../docs/lab8b/README.md), [Practice 11](../docs/practices/practice-11.md). Authentication and React integration are not included. Local venvs and `.env` are ignored by Git.
