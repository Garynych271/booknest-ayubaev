# ЛР10: Full-Stack интеграция BookNest

Дата: 16.12.2026. Проверено на Edge, локальном FastAPI и PostgreSQL 17. Клиент использует только `/api/v1` через Vite dev-proxy; Open Library и прежние mock-адаптеры оставлены как исторические файлы, не подключённые к актуальным маршрутам.

## Требования и результат

| Требование | Статус и доказательство |
| --- | --- |
| Регистрация, вход, каталог, создание, правка, выдача, возврат, выход | подтверждено: [браузерный журнал](browser-results.json), [видео](browser-flow.webm), PNG ниже |
| Реальные роли и серверные данные | подтверждено: библиотекарь создан через обычную регистрацию и повышен доверенным администратором БД; member выдавал/возвращал свою книгу; [SQL](postgres-persistence.txt) |
| API-контракт и единая ошибка | подтверждено: `backend/app/core/errors.py`, `booknest-web/src/api/client.ts`, `backend/tests/test_integration.py`; `code/message/details/request_id` для 404, 409, 422, 500, включая неизвестный маршрут |
| request_id в заголовке и логе | подтверждено: [совпавшая пара](request-id.txt) |
| Однократный refresh после 401 | подтверждено: [Edge-проверка](state-results.json) при контролируемой подмене access-токена; настоящий 30-секундный срок жизни проверялся ранее в ЛР9, не повторялся здесь |
| Loading/success/empty/error и Retry | каталог: все 4 состояния; детали и выдача: загрузка/успех/ошибка, пустое состояние при отсутствии идентификатора; форма выдачи: пусто при отсутствии свободных книг. [Edge-состояния](state-results.json), [реальная остановка backend](outage-results.json) |
| Изолированные API и клиентские тесты | подтверждено: [pytest 1](pytest-run-1.txt), [pytest 2](pytest-run-2.txt), [Vitest](frontend-test.txt) |
| Запуск без правки исходного кода | подтверждено: из отдельного архива Git tree, с новым venv, `npm ci`, новой БД, миграциями и seed; [результат Edge](repro-results.json), PNG ниже |

## Проверки

| Команда | Фактический результат |
| --- | --- |
| Ruff | 0 ошибок, [вывод](ruff.txt) |
| pytest, прогон 1 | 41 passed, 2 warnings внешних библиотек |
| pytest, прогон 2 | 41 passed, 2 warnings внешних библиотек |
| TypeScript / ESLint | exit 0 / exit 0, [логи](frontend-typecheck.txt) и [ESLint](frontend-lint.txt) |
| Vitest | 38 passed, [вывод](frontend-test.txt) |
| Vite build | exit 0, [вывод](frontend-build.txt) |
| Edge E2E | 10 шагов, 0 page errors и 0 неожиданных API 5xx; [JSON](browser-results.json) |
| Edge состояния | 5 проверок, в том числе 409, refresh и Retry; [JSON](state-results.json) |
| PostgreSQL persistence | книга `id=32`, выдача `id=21` возвращена, свободных экземпляров снова 1; [SQL](postgres-persistence.txt) |
| Backend outage | настоящий процесс API остановлен, каталог показал ошибку, после перезапуска Retry восстановил success; [JSON](outage-results.json) |
| Чистый каталог | Python 3.12.16 venv + pip requirements, `npm ci` (249 packages), миграции 001–003, seed 30 книг, API/proxy HTTP 200, каталог 30 книг в Edge, 0 page errors; [JSON](repro-results.json) |

Проверка 409 в форме, delayed loading и сетевой `route.abort` в [state-check.mjs](state-check.mjs) используют контролируемые условия; это не выдаётся за нестабильность настоящего API. [outage-check.mjs](outage-check.mjs) отдельно проверяет действительно остановленный сервер. Исходные скрипты запускаются с одноразовыми учётными данными из окружения; секреты и токены в доказательства не включены.

## Скриншоты и видео

![Каталог после регистрации](screenshots/01-member-catalog.png)
![Создание книги](screenshots/02-create-form.png)
![Созданная книга](screenshots/03-created-book.png)
![Отредактированная книга](screenshots/04-edited-book.png)
![Поиск в каталоге](screenshots/05-catalog-search.png)
![Книга выдана](screenshots/06-issued-loan.png)
![Книга возвращена](screenshots/07-returned-loan.png)
![Выход](screenshots/08-logged-out.png)
![Ошибка 404](screenshots/09-not-found.png)
![Пустой каталог](screenshots/10-empty-catalog.png)
![Автоматический refresh](screenshots/11-refreshed-session.png)
![Ошибка ISBN 409](screenshots/12-duplicate-isbn.png)
![Тёмная тема 375px](screenshots/13-dark-mobile.png)
![Загрузка](screenshots/14-loading.png)
![Контролируемый сетевой сбой](screenshots/15-network-error.png)
![Остановленный backend](screenshots/16-backend-stopped.png)
![Retry после рестарта](screenshots/17-backend-restored.png)
![Запуск из чистого каталога](screenshots/18-clean-launch.png)

Видео полного сценария: [browser-flow.webm](browser-flow.webm). Все PNG сделаны Edge через Playwright; это не макеты. Для показа преподавателю: запустить оба процесса, открыть Vite URL, пройти регистрацию/member, вход librarian, CRUD, затем выдачу/возврат member, показать `X-Request-ID` и совпадающую запись журнала.

## Ограничения

- Open Library/mocks сохраняются в исходниках и исторических тестах, но не вызываются активными React-маршрутами. Wishlist остаётся локальным предпочтением, поскольку API не имеет соответствующего endpoint.
- Селектор выдачи загружает первые 100 свободных книг; прямой переход из карточки также позволяет выбрать книгу из каталога. Для библиотеки более 100 свободных книг потребуется поиск/пагинация селектора.
- Тест 30-секундного фактического истечения access-токена из ЛР9 не повторялся: здесь проверен тот же refresh-путь после контролируемого 401.
- Преподавательский патч регрессии не предоставлен. Устная демонстрация и внешняя оценка остаются за студентом.
- Чистый запуск проверен на staged Git tree до точечного исправления error envelope для неизвестного маршрута; после исправления повторены два полных pytest-прогона и проверен реальный HTTP 404. Повторная установка зависимостей для этой не затрагивающей запуск правки не выполнялась.
