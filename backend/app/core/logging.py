import logging
from time import perf_counter

from fastapi import Request, Response
from starlette.middleware.base import RequestResponseEndpoint

logger = logging.getLogger("uvicorn.access")


async def log_request(request: Request, call_next: RequestResponseEndpoint) -> Response:
    started = perf_counter()
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        return response
    finally:
        logger.info("%s %s %s %.1fms", request.method, request.url.path,
                    status, (perf_counter() - started) * 1000)
