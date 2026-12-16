import logging
from time import perf_counter
from uuid import uuid4

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import RequestResponseEndpoint

from app.core.errors import error_body

logger = logging.getLogger("uvicorn.error")


async def log_request(request: Request, call_next: RequestResponseEndpoint) -> Response:
    request.state.request_id = uuid4().hex
    started = perf_counter()
    status = 500
    try:
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("request_id=%s unhandled request", request.state.request_id)
            response = JSONResponse(status_code=500, content=error_body(
                request, "internal_error", "Сервис временно недоступен.", []))
        status = response.status_code
        response.headers["X-Request-ID"] = request.state.request_id
        return response
    finally:
        logger.info("request_id=%s %s %s %s %.1fms", request.state.request_id,
                    request.method, request.url.path, status, (perf_counter() - started) * 1000)
