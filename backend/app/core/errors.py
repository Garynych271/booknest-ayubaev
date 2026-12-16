import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("uvicorn.error")


def error_body(request: Request, code: str, message: str, details: list[dict]) -> dict:
    return {"code": code, "message": message, "details": details,
            "request_id": getattr(request.state, "request_id", "")}


def problem(status_code: int, location: tuple[str, str], message: str) -> HTTPException:
    kind = "conflict" if status_code == 409 else "not_found"
    return HTTPException(status_code=status_code, detail=[
        {"loc": list(location), "msg": message, "type": kind},
    ])


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        detail = exc.detail
        details = detail if isinstance(detail, list) else []
        code = {401: "unauthorized", 403: "forbidden", 404: "not_found",
                409: "conflict", 422: "validation_error"}.get(exc.status_code, "http_error")
        message = str(detail) if isinstance(detail, str) else (
            details[0]["msg"] if details else "Request failed"
        )
        return JSONResponse(status_code=exc.status_code,
                            content=error_body(request, code, message, details),
                            headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        detail = [{"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
                  for error in exc.errors()]
        return JSONResponse(status_code=422, content=error_body(
            request, "validation_error", "Проверьте введённые данные.", detail))

    @app.exception_handler(Exception)
    async def internal_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("request_id=%s unhandled error", getattr(request.state, "request_id", ""),
                         exc_info=exc)
        return JSONResponse(status_code=500, content=error_body(
            request, "internal_error", "Сервис временно недоступен.", []))
