# ЛР7: Backend BookNest на FastAPI

Дата проверки: 16.12.2026. Сервер: локальный Uvicorn на `127.0.0.1:8000`, Python 3.12.16, FastAPI 0.114.1, Pydantic 2.9.1. Данные хранятся только в памяти процесса и исчезают после перезапуска. Frontend не подключён к этому API, как и требуется на данном этапе.

## Требования и доказательства

| Требование | Статус | Доказательство |
| --- | --- | --- |
| Python 3.12, FastAPI, Pydantic v2, Uvicorn; изолированная структура | Выполнено | `backend/requirements.txt`, `backend/app/`, запуск и тесты на 3.12.16 ниже |
| CRUD книг и авторов; связь автора с книгами | Выполнено | `backend/app/routers/`, `backend/app/repositories/memory.py`, `backend/tests/test_api.py` |
| Поиск, жанр, доступность, сортировка и пагинация | Выполнено | `routers/books.py`, `routers/authors.py`; тесты `test_book_search_filters_sort_and_pagination`, `test_author_search_sort_and_pagination` |
| Depends для хранилища и общая пагинация двух ресурсов | Выполнено | `backend/app/core/dependencies.py` |
| Типизированный `Page[T]`, отдельные Create/Update/Read | Выполнено | `backend/app/schemas/` и экспорт `backend/openapi.json` |
| Два пользовательских валидатора и межполевая проверка | Выполнено | `clean_title`, `clean_name`, `check_copies`; `test_validation_and_patch_invariants` |
| 200, 201, 204, 404, 409, 422; уникальный ISBN | Выполнено | `backend/tests/test_api.py`, `live-http-results.json`; 204 без тела |
| Middleware времени запроса и `/health` | Выполнено | `backend/app/core/logging.py`, `test_request_logging`, живой лог Uvicorn |
| Swagger UI и экспорт OpenAPI | Выполнено | `/docs`, `backend/openapi.json`, снимок ниже |
| Многополевая сортировка; единый формат ошибок | Выполнено | `sort=title,-year`, `sort=-name,id`, `backend/app/core/errors.py`; тесты 409/404/422 |
| Коллекция запросов и реальные доказательства | Выполнено | `booknest.postman_collection.json`, 15 ответов в `live-http-results.json`, PNG ниже |

Маршруты и поля описаны в [API-контракте](../api-design.md). Список книг принимает `q`, `genre`, `available_only`, `page`, `size`, `sort`; список авторов принимает `q`, `page`, `size`, `sort`. GET `/api/v1/authors/{id}/books` использует ту же пагинацию. POST и PATCH проверяют поля через Pydantic; дубликат ISBN даёт 409, удаление автора с книгами тоже даёт 409.

## Проверки

| Проверка | Фактический результат |
| --- | --- |
| `ruff check --no-cache .` на Python 3.12 окружении | exit 0, `All checks passed!` |
| `python -m pytest -q -p no:cacheprovider` на Python 3.12.16 | 10 passed, 1 warning, 3.08 s |
| Живые HTTP-запросы к Uvicorn под Python 3.12.16 | 15/15 ожидаемых статусов; UTC `2026-12-16T13:48:37.610456+00:00` |
| Swagger UI в Edge через Playwright | фактические 201 (автор и книга), 409 (ISBN), 422 (тело), 404 (книга) |

Единственное предупреждение pytest — `DeprecationWarning` внутри установленного `starlette.testclient` о псевдониме `anyio.abc.BlockingPortal`; тесты приложения ошибок не дали. В первоначальном живом запуске логгер `uvicorn.access` вызвал ошибку форматтера; заменён на `uvicorn.error`, добавлен `test_request_logging`, финальный живой лог чистый.

Живой сценарий запускается `python tools/verify_live.py` при запущенном сервере; он записывает настоящие HTTP-ответы в `live-http-results.json`. Тесты `TestClient` изолированы новым хранилищем и **не являются** доказательством живой сети. Коллекция Postman подготовлена, но запуск именно в Postman/Thunder Client не заявляется.

## Снимки Swagger UI

Все PNG сняты Edge/Playwright с локального сервера Python 3.12.16; они не сгенерированы из JSON-лога.

![Обзор Swagger UI](screenshots/swagger-overview.png)

![Создание автора, 201](screenshots/author-created-201.png)

![Создание книги, 201](screenshots/book-created-201.png)

![Дубликат ISBN, 409](screenshots/duplicate-isbn-409.png)

![Ошибка валидации, 422](screenshots/validation-422.png)

![Книга не найдена, 404](screenshots/missing-book-404.png)

## Воспроизведение

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\ruff.exe check --no-cache .
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Открыть `http://127.0.0.1:8000/docs`; импортировать `docs/lab7/booknest.postman_collection.json`. Если `py -3.12` недоступен, установить Python 3.12 локально или через `uv python install 3.12`. Снимки можно повторить `node backend/tools/capture_swagger.mjs` при наличии локального Playwright в `.audit-tools`; этот инструмент аудита и браузер не являются зависимостями backend.

## Ограничения

- Хранилище не переживает перезапуск и не рассчитано на несколько worker-процессов.
- PostgreSQL, JWT, клиент React и реальная выдача книг не входят в ЛР7 и здесь не реализованы.
- Скриншоты подтверждают отображённые сценарии Swagger, а остальные HTTP-коды подтверждены живым журналом и тестами. Публикация PR и устная защита остаются за владельцем проекта.
