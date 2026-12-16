# ЛР8B: ORM, миграции и постоянное хранилище

Проверено 16.12.2026: Python 3.12.16, PostgreSQL 17.2, SQLAlchemy 2.0.59, Alembic 1.20.1, psycopg 3.3.10. Использованы **только отдельные учебные БД** `booknest_lab8b` и `booknest_lab8b_test` в локальном кластере `127.0.0.1:55432`. Пользовательский сервис на 5432 не изменялся. Инструкция: [backend](../../backend/README.md), [схема/seed](../../db/README.md).

| Обязательное требование | Результат | Доказательство |
| --- | --- | --- |
| Семь ORM-моделей, 1:N, M:N, 1:1, ограничения ЛР8A | Выполнено | [модели](../../backend/app/db/models.py), [сравнение БД](schema-comparison.txt): 29 исходных столбцов, 32 ограничения, 13 индексов без различий |
| Engine, фабрика, `get_db`, `expire_on_commit=False`, URL из окружения | Выполнено | [конфигурация](../../backend/app/db/session.py), [зависимость](../../backend/app/core/dependencies.py), [пример без секрета](../../backend/.env.example) |
| Две ревизии; пустая БД → head; downgrade -1 → head | Выполнено | [ревизии](../../backend/alembic/versions/), [реальный журнал цикла](migration-cycle.txt), [снимок](screenshots/migration-cycle.png) |
| Воспроизводимый seed | Выполнено | `db/seed.sql` применён после миграций: 5 авторов, 5 жанров, 30 книг, 10 пользователей, 20 выдач |
| Все эндпоинты ЛР7 на БД, контракт сохранён | Выполнено | [репозитории](../../backend/app/repositories/sql.py), [сервисы](../../backend/app/services/catalog.py), [сравнение OpenAPI](api-contract.txt): шесть старых путей без изменений параметров, тел и ответов; добавлен `/loans` |
| Фильтр, поиск, сортировка, пагинация в SQL | Выполнено | [запросы репозиториев](../../backend/app/repositories/sql.py), [pytest](pytest-results.txt), [16 живых HTTP-сценариев](live-http.json) |
| Нет N+1 в списках | Выполнено | `selectinload(Book.author, Book.genres)` в репозитории; [настоящий SQL-лог](sql-log.txt): 11 SELECT лениво против 3 с `selectinload` на пяти книгах |
| Транзакционная выдача, конкурентный 409 | Выполнено | условный `UPDATE ... RETURNING` и INSERT в одной сессии; [параллельный тест](../../backend/tests/test_loans.py) дал 201/409 и одну выдачу |
| Без `create_all()`, без сессии на уровне модуля | Выполнено | схема создаётся только Alembic; `get_db` открывает/закрывает сессию на запрос |

Базовая ревизия совпадает с DDL ЛР8A по всем 29 столбцам и 32 ограничениям. Вторая **добавляет** nullable `books.summary` для упражнения практики 11 и два исходных индекса; поэтому при сравнении столбцов это единственное ожидаемое добавление. `alembic check` после повторного применения не нашёл новых операций. Исходный seed применён без правок.

Ruff: [0 ошибок](ruff-results.txt). Pytest: [11/11](pytest-results.txt) на отдельной PostgreSQL test-БД; одно стороннее `DeprecationWarning` из Starlette/AnyIO. Старые 10 тестов ЛР7 проверены на SQL-реализации. Дополнительно [16 реальных HTTP-сценариев](live-http.json) на запущенном Uvicorn: CRUD, фильтр, 404/409/422 и выдача. После перезапуска процесса книга 31 всё ещё возвращалась с `available_copies: 0`: [сырой HTTP-ответ](persistence-http.txt). Набор прежних OpenAPI-параметров, request body и response-описаний не изменился.

## Снимки

Первые четыре PNG сняты Edge с браузерного представления **подлинных psql/Alembic/SQLAlchemy-выводов**. Это не pgAdmin и не снимок терминала; полные исходные логи сохранены выше. Два последних PNG сняты непосредственно с работающей Swagger UI локального FastAPI. Для загрузки Swagger UI при аудите официальные JS/CSS были временно скачаны с CDN и подставлены браузеру; в приложение они не добавлялись. Снимки проверены визуально. [Скрипт съёмки](../../backend/tools/capture_lab8b.mjs) требует локальный Edge, Playwright в `.audit-tools`, учебный API на 8011 и БД на 55432; по умолчанию создаёт новую демонстрационную книгу и выдачу.

![Структура учебной БД](screenshots/database-structure.png)

![История и цикл миграций](screenshots/migration-cycle.png)

![Ленивая загрузка, 11 SELECT](screenshots/nplusone-before.png)

![selectinload, 3 SELECT](screenshots/nplusone-after.png)

![Успешная выдача в Swagger UI](screenshots/loan-success-201.png)

![Конфликт 409 в Swagger UI](screenshots/loan-conflict-409.png)

## Ограничения

- Данные seed синтетические, не преподавательские. Историческая БД ЛР8A использовалась только для чтения при сравнении; backend не подключается к ней.
- Миграция с преобразованием `full_name` и обратным склеиванием — дополнительный challenge, не выполнялся. `books.summary` допускает обратимый **структурный** откат, но заполненные значения этого нового поля при `downgrade -1` были бы потеряны; это не заявляется как data-preserving migration.
- Frontend, JWT и ЛР9 не затронуты. Ручная защита и приёмка преподавателем остаются.
