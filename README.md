# BookNest

Накопительный учебный проект курса «Современные веб-технологии». React + Vite + TypeScript сохранён; FastAPI/PostgreSQL backend теперь включает JWT-аутентификацию ЛР9. React подключён к серверным `/auth/*`, но каталог по-прежнему использует Open Library, а учебные формы ЛР6B остаются локальными. [Схема и запуск БД](db/README.md), [проверки ЛР9](docs/lab9/README.md), [практика 12](docs/practices/practice-12.md).

## Запуск

```powershell
cd booknest-web
npm ci
$env:VITE_BOOKNEST_API_URL = 'http://127.0.0.1:8000'
npm run dev
```

Сначала запустите backend по [инструкции](backend/README.md), затем Vite. Если Vite выберет другой порт, добавьте его origin в `CORS_ORIGINS` backend и перезапустите сервер. Для production-проверки: `npm run build`, затем `npm run preview`.

Swagger UI доступен на `http://127.0.0.1:8000/docs`; актуальный [OpenAPI](backend/openapi.json) и доказательства ЛР9 приведены в [отчёте](docs/lab9/README.md).

## Возможности

- Поиск по названию и автору с debounce 350 мс, фильтры по жанру и доступности, три сортировки и сброс.
- Пагинация Open Library по 20 записей, счётчик результатов и блокировка кнопок на границах.
- Взаимоисключающие состояния loading, success, empty и error; Retry и отдельные сообщения network, 4xx, 5xx и timeout.
- Отмена устаревших запросов через `AbortController` и cleanup общего `useFetch<T>`; отдельная загрузка страницы книги и обработка 404.
- Wishlist и локальные учебные записи в `localStorage`, включая миграцию данных ЛР3/ЛР4.
- Маршруты каталога, деталей, create/edit формы, wishlist, login и 404; поиск, фильтры, сортировка и страница хранятся в query string.
- Единая форма из восьми полей с клиентской и межполевой Zod-валидацией, prefill и отображением mock-ошибок 422/409/500.
- Настоящие регистрация/вход/выход, защищённые маршруты, роли member/librarian, Bearer и однократный refresh при 401.
- Форма выдачи `/loan` с Zod/RHF (`onBlur`), межполевой датой, локальными mock 422/409 и переходом к `/loans/:loanId`; защита несохранённых изменений у форм выдачи и книги.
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

На коде ЛР9: TypeScript и ESLint exit 0, Vitest 35/35, Vite build exit 0; Ruff exit 0, pytest на PostgreSQL 32/32. Реальные HTTP, браузерные проверки и ограничения описаны в [отчёте ЛР9](docs/lab9/README.md). Исторический Lighthouse 100/100 ЛР6B не переносится на новые страницы входа/регистрации.

## Ограничения

- Каталог и обложки зависят от доступности Open Library; аварийные ответы 429/503 и некорректный JSON воспроизводятся контролируемыми моками и явно помечены в отчёте.
- Доступность означает `ebook_access:public`, а не наличие физического экземпляра BookNest.
- CRUD-адаптер формы frontend учебный и локальный: он пока не подключён к новому backend, записи сохраняются только для текущего origin.
- Форма выдачи `/loan` сохраняет данные только в локальном mock adapter; серверные выдачи и возврат существуют отдельно в API, без полной клиентской интеграции ЛР10.
- Преподавательский `vuln-lab` не предоставлен; два пункта [security review](docs/security-review.md) (HTTPS развёртывания и rate limiting входа) пока открыты.
- ЛР1–5 опубликованы отдельными PR. Ветка `lab-6b/router-forms` основана на `lab-6a/hooks` (`63053b8`); push и создание PR для ЛР6B не выполнялись.
