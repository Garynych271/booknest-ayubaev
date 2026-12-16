# BookNest API

Python 3.12, FastAPI, Pydantic v2 and Uvicorn. API contract: [`docs/api-design.md`](../docs/api-design.md). Data is kept in memory and reset on server restart.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Swagger UI: `http://127.0.0.1:8000/docs`. No database, authentication or frontend integration is included in Lab 7.
