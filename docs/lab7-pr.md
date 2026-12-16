# PR: ЛР7 — Backend BookNest на FastAPI

## Что сделано

- Добавлен отдельный `backend/` на Python 3.12 / FastAPI / Pydantic v2 / Uvicorn без изменений frontend.
- Реализованы CRUD книг и авторов, поиск, фильтры, пагинация, многополевая сортировка, проверка ISBN и зависимость in-memory хранилища.
- Добавлены схемы Create/Update/Read, `Page[T]`, валидаторы, единый JSON-формат ошибок, логирование и `/health`.
- Экспортированы `backend/openapi.json` и коллекция Postman. PostgreSQL, JWT и подключение React не выполнялись.

## Как проверить

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\ruff.exe check --no-cache .
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Swagger UI: `http://127.0.0.1:8000/docs`. Полная матрица требований, живые ответы и ограничения: [отчёт ЛР7](lab7/README.md). Контракт до реализации: [API design](api-design.md).

## Результаты

| Проверка | Результат |
| --- | --- |
| Python | 3.12.16 |
| Ruff | exit 0 |
| pytest | 10 passed, 1 warning в стороннем Starlette |
| Живой Uvicorn/HTTP | 15/15 сценариев; 200/201/204/404/409/422 |
| Edge/Swagger | подлинные PNG для обзора, 201, 409, 422, 404 |

![Swagger UI](lab7/screenshots/swagger-overview.png)
![Создание книги 201](lab7/screenshots/book-created-201.png)
![Дубликат ISBN 409](lab7/screenshots/duplicate-isbn-409.png)
![Валидация 422](lab7/screenshots/validation-422.png)
![Отсутствующая книга 404](lab7/screenshots/missing-book-404.png)

## Самопроверка

- [x] Полный CRUD двух ресурсов, фильтрация, сортировка и общая пагинация.
- [x] Все обязательные HTTP-коды; 204 без тела; проверка ISBN и связи автора.
- [x] Pydantic-схемы и валидаторы; Depends и `Page[T]`.
- [x] Middleware, health, Swagger, OpenAPI, коллекция запросов.
- [x] Ruff, автотесты и живые HTTP-проверки на Python 3.12.
- [ ] Устная защита и приёмка преподавателем.

Head: `lab-7/api`, base: `coursework/week8` до объединения зависимых PR. Это готовый текст описания, но push и создание PR не выполнялись.
