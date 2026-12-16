from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import API_PREFIX, APP_DESCRIPTION, APP_TITLE, APP_VERSION
from app.core.errors import install_error_handlers
from app.core.logging import log_request
from app.core.security import settings
from app.routers.auth import router as auth_router
from app.routers.authors import router as authors_router
from app.routers.books import router as books_router
from app.routers.loans import router as loans_router

app = FastAPI(title=APP_TITLE, version=APP_VERSION, description=APP_DESCRIPTION)
app.add_middleware(CORSMiddleware, allow_origins=settings().cors_origins,
                   allow_credentials=False,
                   allow_methods=["GET", "POST", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type"])
app.middleware("http")(log_request)
install_error_handlers(app)
app.include_router(authors_router, prefix=API_PREFIX)
app.include_router(books_router, prefix=API_PREFIX)
app.include_router(loans_router, prefix=API_PREFIX)
app.include_router(auth_router, prefix=API_PREFIX)


@app.get("/health", response_model=dict[str, str], status_code=200, tags=["health"])
def health() -> dict[str, str]:
    """Return the process health without relying on external services."""
    return {"status": "ok"}
