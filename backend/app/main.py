from fastapi import FastAPI

from app.config import APP_DESCRIPTION, APP_TITLE, APP_VERSION

app = FastAPI(title=APP_TITLE, version=APP_VERSION, description=APP_DESCRIPTION)


@app.get("/health", response_model=dict[str, str], status_code=200, tags=["health"])
def health() -> dict[str, str]:
    """Return the process health without relying on external services."""
    return {"status": "ok"}
