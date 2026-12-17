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

Backend-регрессия в одноразовом Python 3.12-контейнере на новой `booknest_lab11_audit_test`: Ruff прошёл; первый pytest — **40 passed, 1 failed** из-за тестового CORS-origin (`http://localhost:5173` ожидался тестом, production Compose использует `[]`). В CI добавлен этот origin **только для тестов**. Повторный локальный запуск Ruff прошёл, но pytest не стартовал из-за потери JSON-кавычек в аргументе `docker run --env` под PowerShell. До третьего запуска Docker Engine снова перестал отвечать; итоговый зелёный pytest на текущей ветке **не подтверждён**. Исторические 41/41 ЛР10 не подменяют эту проверку.

GitHub Actions не запускался: PR не публиковался. Пять дефектов практики 14 пока прошли только статический разбор Compose, без реальных симптомов и замеров. После повторного запуска Docker Desktop нужны backend pytest с `CORS_ORIGINS` из host env (`docker run --env CORS_ORIGINS`, без передачи JSON как CLI-аргумента), пять изолированных диагностических запусков и замер кеша сборки.
