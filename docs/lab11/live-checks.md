# Реальные Docker-проверки, 17.12.2026

Использован только отдельный Compose-проект `booknest-lab11-audit-20261216`; пять существующих контейнеров проекта `baltr` оставались в состоянии `Exited (255)` до и после проверки. Учебный стек работал на `127.0.0.1:18080`; наружу опубликован только порт web.

| Проверка | Фактический результат |
| --- | --- |
| `docker info`, `docker compose version` | Engine 27.4.0, Compose v2.31.0-desktop.2 |
| `docker compose -p booknest-lab11-audit-20261216 up -d --build` | После исправления build-context exit 0; `db` и `api` стали `healthy`, `web` запустился |
| `docker compose ps` | `db` — `5432/tcp`, `api` — `8000/tcp`, `web` — `127.0.0.1:18080->80/tcp` |
| `docker compose exec api id` | `uid=10001(appuser) gid=10001(appuser)` |
| Лог API и `alembic_version` | Реально применены ревизии `001_lab8a_schema`, `002_book_summary_indexes`, `003_user_auth`; версия в БД `003_user_auth` |
| `psql \dt` внутри `db` | 8 таблиц, включая 7 предметных и `alembic_version` |
| `docker image inspect ... --format '{{.Size}}'` | web **48 744 804 байта (48,7 MB)**; api **203 133 162 байта (203,1 MB)**. Web ниже обязательных 100 MB; уменьшение API ниже 200 MB — необязательное задание, не выполнено |
| HTTP через Nginx | `GET /api/v1/books` 200 JSON; `/books/42` 200 HTML; `/docs` 200 HTML; `/openapi.json` 200 JSON; `/api/v1/auth/me` без токена 401 JSON |
| Edge/Playwright | Регистрация и вход, доверенное назначение роли librarian в учебной БД, создание и редактирование книги, выдача и возврат, выход, прямой переход и reload книги: HTTP 200/200, `pageerror` 0. Сохранены 9 настоящих PNG |
| Том после `down` без `-v` и повторного `up -d` | Книга `id=1`, название `Контейнерный BookNest: обновлено`, `available_copies=2`; выдача `id=1` возвращена; web снова HTTP 200. Именованный том остался на месте |
| `docker system df` | Команда чтения выполнена; результат относится ко всему Engine, включая чужие ресурсы, поэтому не интерпретируется как размер BookNest |

Первая сборка web выявила зависимость frontend от `data/books.js` вне build-context; после добавления файла и его TypeScript-декларации в минимальный корневой контекст сборка прошла. Приложение и миграция wishlist не менялись. Внутри `npm ci` также появилось предупреждение о 13 уязвимостях зависимостей (9 moderate, 2 high, 2 critical); зависимости в ЛР11 не обновлялись, вывод аудита не считается исправлением.

Backend-регрессия выполнена в одноразовом Python 3.12-контейнере на отдельной `booknest_lab11_audit_test`. Первый pytest дал **40 passed, 1 failed**: тест ожидал CORS-origin `http://localhost:5173`, а production Compose обоснованно использует `[]`. В CI этот origin добавлен **только для тестов**. После передачи `CORS_ORIGINS` из host env в контейнер (с сохранением JSON-кавычек) Ruff и повторный pytest прошли:

```text
All checks passed!
.........................................                                [100%]
41 passed, 3 warnings in 7.67s
```

Три предупреждения исходят из `starlette`, `anyio` и `passlib`/`crypt`; они не являются провалом тестов. GitHub Actions не запускался: PR не публиковался. Пять дефектов практики 14 проверены отдельно, не в рабочем Compose; реальные симптомы и времена приведены в [docker-debug.md](../docker-debug.md). В конце проверки собственные `db` и `api` были `healthy`, `web` доступен на `127.0.0.1:18080`; пять контейнеров `baltr` оставались остановленными.

Фрагмент финального вывода диагностических команд учебного проекта:

```text
api Up 12 minutes (healthy) 8000/tcp
db Up 12 minutes (healthy) 5432/tcp
web Up 12 minutes 127.0.0.1:18080->80/tcp
booknest-lab11-audit-20261216-web 48.7MB
booknest-lab11-audit-20261216-api 203MB
```

`docker system df` запускался только для чтения; его общие цифры не приведены, поскольку включают пользовательские ресурсы вне учебного проекта. В журнале `db` видны штатные checkpoint и отклонение дубликата ISBN из backend-теста; это не отказ работающего сервиса.
