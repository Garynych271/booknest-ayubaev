# BookNest

Накопительный учебный проект курса «Современные веб-технологии». Актуальное приложение: React + Vite + TypeScript, FastAPI, PostgreSQL 17, SQLAlchemy/Alembic и JWT. Каталог, управление книгами, выдача и возврат работают через собственный API; прежние Open Library и mock-модули сохранены только как исторические исходники. [Схема БД](db/README.md), [проверки ЛР10](docs/lab10/README.md), [практика 13](docs/practices/practice-13.md).

Публичная учебная среда: **<https://booknest-ayubaev.francecentral.cloudapp.azure.com/>**. Учётные записи для проверки: `booknest-member-demo@example.com` и `booknest-librarian-demo@example.com`; пароли не опубликованы, их следует получить у владельца VM по защищённому каналу. [Runbook](docs/deployment.md) и [фактические проверки ЛР12](docs/lab12/README.md).

## Запуск

### Запуск в Docker

Нужны работающий Docker Engine и Docker Compose v2. Из корня репозитория скопируйте `.env.example` в игнорируемый `.env`, заполните два пустых значения и выполните:

```powershell
Copy-Item .env.example .env
# В .env задайте POSTGRES_PASSWORD и SECRET_KEY, затем:
docker compose up -d --build
```

`POSTGRES_PASSWORD` задавайте случайной буквенно-цифровой строкой (например, hex), чтобы она была безопасной частью URL подключения. `SECRET_KEY` должен быть случайной строкой минимум 32 символа; для генерации можно использовать `python -c "import secrets; print(secrets.token_hex(32))"`. Эти значения не добавляйте в Git. Схема создаётся Alembic автоматически до запуска API; на новой БД каталог пуст, ручной seed для старта не нужен.

| Переменная `.env` | Назначение |
| --- | --- |
| `POSTGRES_DB` | Имя отдельной БД контейнера, по умолчанию `booknest` |
| `POSTGRES_USER` | Пользователь этой БД, по умолчанию `booknest` |
| `POSTGRES_PASSWORD` | Новый случайный пароль БД; обязательный, без значения по умолчанию |
| `SECRET_KEY` | Новый случайный ключ JWT, минимум 32 символа; обязательный |
| `WEB_PORT` | Единственный опубликованный порт, по умолчанию `8080`, только `127.0.0.1` |

Откройте `http://127.0.0.1:8080` (или свой `WEB_PORT`); `/api/v1` и `/docs` доступны через тот же Nginx. API обращается к PostgreSQL по имени сервиса `db`; порты API и БД не опубликованы. Клиентский `/books/42` должен получать HTML SPA при прямом открытии; если книги 42 нет, React покажет собственное сообщение «не найдено», это не ошибка Nginx. Для демонстрации содержимого сначала создайте книгу под ролью библиотекаря. Публичная регистрация не выдаёт эту роль; доверенное назначение описано в [backend/README.md](backend/README.md).

`docker compose down` останавливает стек, **не удаляя** именованный том БД; `docker compose up -d` запускает его снова с теми же данными. Не используйте `down -v` для обычной остановки. Диагностика: `docker compose ps`, `docker compose logs api`, `docker compose logs db`, `docker compose exec api id`, `docker compose exec db sh`, затем внутри БД `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c '\dt'`; размеры и диск: `docker images`, `docker system df`. Запуск с уникальным `-p booknest-lab11-audit` пригоден для отдельной учебной проверки и не затрагивает другие Compose-проекты.

**Проверено 17.12.2026:** в отдельном учебном Compose-проекте собраны и запущены все три сервиса; web-образ 48,7 MB, миграции применились автоматически, книга и выдача сохранились после `down/up`. Через Nginx прошёл браузерный сценарий регистрации, управления книгой, выдачи и возврата; backend pytest 41/41, frontend Vitest 38/38. Подробности и ограничения: [ЛР11](docs/lab11/README.md) и [практика 14](docs/practices/practice-14.md). GitHub Actions ещё не запускался, так как PR не опубликован.

### Локальный запуск

Нужны Python 3.12, Node.js, PostgreSQL 17 и `psql`/`createdb`. Если `py -3.12` не зарегистрирован, используйте полный путь к установленному Python 3.12 в первой команде. Создайте **новые** БД приложения и тестов (например, `booknest` и `booknest_test`), не используя существующие пользовательские БД. В `backend/` скопируйте `.env.example` в игнорируемый `.env`: задайте свой `DATABASE_URL`, `TEST_DATABASE_URL`, случайный `SECRET_KEY` минимум 32 символа и список `CORS_ORIGINS`. В `booknest-web/` скопируйте `.env.example` в `.env`, укажите адрес запущенного API в `VITE_API_TARGET`; `VITE_API_BASE_URL` оставьте относительным `/api/v1`. Адреса и секреты в исходниках менять не нужно.

```powershell
cd backend
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv312\Scripts\alembic.exe -c alembic.ini upgrade head
psql -d booknest -v ON_ERROR_STOP=1 -f ../db/seed.sql  # только один раз на пустой БД
.\.venv312\Scripts\python.exe -m uvicorn app.main:app
```

В другом терминале:

```powershell
cd booknest-web
npm ci
npm run dev
```

Откройте URL, выданный Vite. Vite proxy пересылает `/api` на `VITE_API_TARGET`, поэтому в разработке браузер использует один origin. Чтобы получить библиотекаря, зарегистрируйте обычного пользователя, затем **доверенный администратор БД** может изменить его роль SQL-командой из [backend/README.md](backend/README.md); публичная регистрация роль не принимает. Детали запуска, тестовой БД и Swagger: [backend/README.md](backend/README.md). Схема создаётся только миграциями, seed запускается только в пустой учебной БД.

## Возможности

- Поиск по названию и автору с debounce 350 мс, фильтры по жанру и наличию экземпляров, сортировка по названию/году и сброс.
- Серверная пагинация по 20 записей, счётчик результатов и блокировка кнопок на границах.
- Взаимоисключающие состояния loading, success, empty и error; Retry и отдельные сообщения network, 4xx, 5xx и timeout.
- Отмена устаревших запросов через `AbortController` и cleanup общего `useFetch<T>`; отдельная загрузка страницы книги и обработка 404.
- Wishlist остаётся локальным предпочтением в `localStorage`; книги и выдачи хранятся в PostgreSQL. Старые локальные записи сохраняются как исторические, но не выдаются за книги текущего API.
- Маршруты каталога, деталей, create/edit формы, wishlist, login и 404; поиск, фильтры, сортировка и страница хранятся в query string.
- Форма книги использует Zod/RHF, prefill и серверные ошибки 422/409; автор находится или создаётся через API.
- Настоящие регистрация/вход/выход, защищённые маршруты, роли member/librarian, Bearer и однократный refresh при 401.
- Форма выдачи `/loan` использует Zod/RHF (`onBlur`), серверное сохранение и переход к `/loans/:loanId`, где работает возврат; защита несохранённых изменений сохранена.
- Страница «Мои книги» с поиском по названию/автору в `?q=` и воспроизводимой ссылкой; осмысленная 404.
- Адаптивность 375 / 768 / 1440 px, сохраняемый переключатель светлой/тёмной темы, клавиатурная навигация.

## Архитектура

- `booknest-web/src/app/` содержит дерево nested routes, общий layout и `RequireAuth`; `App` владеет wishlist.
- `booknest-web/src/pages/` содержит тонкие компоненты маршрутов, `features/` — каталог, детали, wishlist и форму.
- `booknest-web/src/api/` изолирует `fetch`, нормализацию ответов и типизированные ошибки.
- `booknest-web/src/shared/hooks/` содержит `useFetch<T>` и `useDebounce<T>`; `features/books/useBooks.ts` связывает hooks с API.
- `booknest-web/src/shared/contexts/` содержит `ThemeContext` и `AuthContext` с текущим пользователем backend; токены хранятся в `sessionStorage`.
- `booknest-web/src/shared/` содержит UI, preferences, URL helpers и Zod-схему формы.
- `booknest-web/src/types.ts` содержит предметные интерфейсы и union-типы.
- `booknest-web/src/styles/` сохраняет дизайн-токены, Grid/Flexbox и темы ЛР2–4.

Подробные границы слоёв и маршруты: [docs/lab6b/architecture.md](docs/lab6b/architecture.md).

## Практические занятия 2–7

Матрица обязательных требований, ссылки на исторические реализации и честно отмеченные ручные действия собраны в [docs/practices/README.md](docs/practices/README.md). Практики оформлены отдельными коммитами ветки `coursework/practices-2-7`; преподавательские материалы и неудачные снимки DevTools не подменялись вымышленными доказательствами.

Результаты недели 8: [практика 8](docs/practices/practice-8.md), [аудит ЛР6B](docs/lab6b/README.md), [СРС 8 и frontend-чек-лист](docs/homework/week8/README.md). Сценарии и скриншоты получены Edge; mock 422/409 не являются настоящими HTTP-ответами.

## Проверки

```powershell
cd booknest-web
npm run typecheck
npm run lint
npm test
npm run build
```

На коде ЛР10: TypeScript, ESLint, Vite build и Ruff exit 0; Vitest 38/38, pytest на отдельной PostgreSQL БД 41/41 дважды. Браузерный сценарий, запуск в чистом каталоге и ограничения: [отчёт ЛР10](docs/lab10/README.md).

## Ограничения

- В текущем API нет хранения wishlist на сервере; список желаемого остаётся предпочтением браузера.
- Исторические модули Open Library и локальных форм сохранены для проверок предыдущих лабораторных, но актуальные маршруты их не вызывают.
- Преподавательский `vuln-lab` не предоставлен; в [security review](docs/security-review.md) остаётся открытым rate limiting входа. HTTPS развёртывания проверен в ЛР12.
- ЛР1–5 опубликованы отдельными PR. Ветка `lab-6b/router-forms` основана на `lab-6a/hooks` (`63053b8`); push и создание PR для ЛР6B не выполнялись.
