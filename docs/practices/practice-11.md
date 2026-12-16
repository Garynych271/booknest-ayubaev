# Практика 11: ORM против SQL, N+1 и Alembic

Цель: увидеть SQL за ORM, устранить N+1 и воспроизвести цикл миграций. Проверки выполнены 16.12.2026 на **настоящем PostgreSQL 17.2** в отдельных учебных БД; полный [отчёт ЛР8B](../lab8b/README.md).

| Пункт практики | Статус | Проверяемый результат |
| --- | --- | --- |
| Три модели, `relationship`/`back_populates`, M:N через `secondary` | Выполнено | [семь моделей](../../backend/app/db/models.py), включая `Book.genres`/`Genre.books`; мапперы настроились без ошибок |
| `echo=True`, фабрика и `get_db` | Выполнено | [демонстрация с echo](../../backend/tools/practice11_queries.py), [фабрика](../../backend/app/db/session.py); в боевом engine echo не включён |
| Alembic `target_metadata`, первая ревизия, сравнение DDL | Выполнено | [env.py](../../backend/alembic/env.py), [ревизия 001](../../backend/alembic/versions/001_lab8a_schema.py), [сравнение 29/32/13](../lab8b/schema-comparison.txt) |
| Переписать запрос на `select()` и сравнить SQL | Выполнено | Q08 из [рукописного SQL](../../db/queries.sql) перенесён в [скрипт](../../backend/tools/practice11_queries.py); [лог](../lab8b/sql-log.txt), 8 строк в обоих вариантах |
| Намеренно воспроизвести N+1 в изолированном сценарии | Выполнено | 5 книг, 11 SELECT при lazy loading: [лог](../lab8b/sql-log.txt), [PNG](../lab8b/screenshots/nplusone-before.png) |
| Устранить N+1 через `selectinload` | Выполнено | 5 книг, 3 SELECT в демонстрации; основной [репозиторий](../../backend/app/repositories/sql.py) использует eager loading: [PNG](../lab8b/screenshots/nplusone-after.png) |
| Добавить поле, проверить ревизию, применить/откатить/повторить | Выполнено | nullable `books.summary` во [вручную проверенной ревизии 002](../../backend/alembic/versions/002_book_summary_indexes.py), [реальный журнал](../lab8b/migration-cycle.txt) |
| Репозиторий `list/get/create/update/delete`, пагинация в БД | Выполнено | [AuthorRepository и BookRepository](../../backend/app/repositories/sql.py), [регрессия](../lab8b/pytest-results.txt) |
| Самостоятельная часть: перевести прежние API-эндпоинты на PostgreSQL | Выполнено | 10/10 прежних тестов плюс новый тест выдачи; [контракт](../lab8b/api-contract.txt), [живые HTTP-ответы](../lab8b/live-http.json) |
| Challenge: обратимое разделение `full_name` | Не выполнялось | Необязательная миграция потребовала бы нового поля: текущая схема хранит `authors.name` и `profiles.display_name`, но не `full_name` |

**Сравнение Q08.** Ручной SQL использует `JOIN genres ON genres.id = books.primary_genre_id`, фильтрует `g.code='scifi'` и `available_copies>0`, сортирует по году и ID, ограничивает 10 строк. ORM-`select()` выражает те же операции; реальный выполненный SQL использует параметры драйвера вместо подстановки значений, а `compile(..., literal_binds=True)` в логе дан только для чтения. Оба запроса вернули 8 строк на одном seed. Это не доказательство, что тексты SQL байтово одинаковы.

**N+1.** При ленивом варианте 1 запрос загружает книги, затем по 5 запросов — авторов и жанры. При `selectinload` выполняются 1 запрос книг и 2 пакетных запроса связей. Полные команды, SQL и результаты находятся в [логе](../lab8b/sql-log.txt); намеренно дефектная загрузка существует только в демонстрационном скрипте, не в маршрутах.

Для защиты: сессия живёт один HTTP-запрос, `expire_on_commit=False` позволяет читать созданный объект после commit; `selectinload` пакетно загружает связи; миграция фиксирует изменения схемы и проверяется откатом. `summary` при downgrade удаляется, поэтому заполненные значения поля не сохранятся — это не data-transform challenge.
