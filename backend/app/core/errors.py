from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


def problem(status_code: int, location: tuple[str, str], message: str) -> HTTPException:
    kind = "conflict" if status_code == 409 else "not_found"
    return HTTPException(status_code=status_code, detail=[
        {"loc": list(location), "msg": message, "type": kind},
    ])


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_error(_request: Request, exc: HTTPException) -> JSONResponse:
        detail = exc.detail
        if not isinstance(detail, list):
            detail = [{"loc": ["request"], "msg": str(detail), "type": "http_error"}]
        return JSONResponse(status_code=exc.status_code, content={"detail": detail},
                            headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        detail = [{"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
                  for error in exc.errors()]
        return JSONResponse(status_code=422, content={"detail": detail})

    @app.exception_handler(Exception)
    async def internal_error(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(status_code=500, content={"detail": [
            {"loc": ["request"], "msg": "Internal server error", "type": "internal_error"},
        ]})
