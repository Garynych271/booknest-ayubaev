# BookNest: SQL-схема ЛР8A

Схема проектировалась до DDL: [обоснование 3NF и ON DELETE](../docs/lab8a/design.md). Исходники ER: [SVG](er-diagram.svg) и [DBML](er-diagram.dbml). [PNG из SVG](er-diagram.png) и [снимок схемы в dbdiagram.io](er-diagram-dbdiagram.png) сохранены отдельно. Второй PNG получен снимком реально отображённой схемы, а не через кнопку экспорта сервиса.

| Таблица | Назначение |
| --- | --- |
| `authors`, `books` | Автор 1:N книги, ISBN и учёт экземпляров. |
| `genres`, `book_genres` | Жанры M:N книги; составной PK `(book_id, genre_id)`. |
| `users`, `profiles` | Читатель и его профиль 1:1 через PK/FK. |
| `loans` | История выдач N:1 к читателю и книге. |

Основной жанр книги выбирается отложенным составным FK `(books.id, primary_genre_id) → book_genres(book_id, genre_id)`. Поэтому `schema.sql` и `seed.sql` выполняются целиком, а новая книга и её основная связь вставляются в одной транзакции. `BookRead.genre` ЛР7 соответствует коду выбранного жанра.

## ЛР8B

Backend теперь использует PostgreSQL через [ORM-модели](../backend/app/db/models.py) и [две Alembic-ревизии](../backend/alembic/versions/). На **новой пустой учебной БД** выполните `cd backend`, задайте `DATABASE_URL`, затем `alembic -c alembic.ini upgrade head`. После возврата в корень репозитория один раз запустите `psql -v ON_ERROR_STOP=1 -f db/seed.sql` с подключением к той же БД. **Не запускайте `db/schema.sql` поверх миграций**: первая ревизия создаёт те же семь таблиц. Вторая добавляет только nullable `books.summary` и два индекса ЛР8A. Столбцы исходной схемы (29), ограничения (32) и индексы (13) сопоставлены с отдельной БД ЛР8A: [фактическое сравнение](../docs/lab8b/schema-comparison.txt). Полный порядок запуска и тестирования: [backend/README.md](../backend/README.md).

## Запуск

Нужны PostgreSQL 17 и `psql`. Используйте **только отдельную пустую учебную БД**. Если есть доступ к собственному кластеру, создайте `booknest_lab8a` там и задайте подключение в окружении; не применяйте скрипты к существующей пользовательской базе. В наших проверках использовался временный локальный кластер на `127.0.0.1:55432`, UTF-8, без доступа с внешней сети:

```powershell
initdb -D "$env:TEMP\booknest-lab8a-pg" -U booknest_admin -A trust --no-instructions
pg_ctl -D "$env:TEMP\booknest-lab8a-pg" -l "$env:TEMP\booknest-lab8a-pg\server.log" -o "-p 55432 -h 127.0.0.1" start
createdb -h 127.0.0.1 -p 55432 -U booknest_admin -T template0 -E UTF8 --lc-collate=C --lc-ctype=C booknest_lab8a
$env:PGHOST = '127.0.0.1'
$env:PGPORT = '55432'
$env:PGUSER = 'booknest_admin'
$env:PGDATABASE = 'booknest_lab8a'
psql -X -w -v ON_ERROR_STOP=1 -f db/schema.sql
psql -X -w -v ON_ERROR_STOP=1 -f db/seed.sql
psql -X -w -v ON_ERROR_STOP=1 -f db/queries.sql
psql -X -w -v ON_ERROR_STOP=1 -f db/transaction-demo.sql
psql -X -w -v ON_ERROR_STOP=1 -f db/verify.sql
```

Команды `psql -f db/...` выше запускаются из корня репозитория. После запуска схемы на чистой БД снимите планы `psql -f db/explain-indexes.sql`, затем примените `psql -f db/indexes.sql` и снимите планы повторно. `db/benchmark.sql` создаёт отдельную схему `lab8a_benchmark` с 500 000 синтетических книг и запускается **один раз** только в учебной БД. Три заведомо неверные вставки: `psql -X -v ON_ERROR_STOP=0 -f db/constraint-tests.sql`; ожидаются три ошибки, поэтому код завершения без `ON_ERROR_STOP` сам по себе не является доказательством успеха. Сравнивайте текст ошибок и неизменные счётчики.

Для демонстрационного кластера `trust` допустим только при привязке к `127.0.0.1`; не используйте его для сетевого или постоянного сервера. После работы остановите его `pg_ctl -D "$env:TEMP\booknest-lab8a-pg" stop`. Паролей и строк подключения с секретами в репозитории нет.

Скрипты одноразового первоначального создания намеренно не содержат `DROP DATABASE` и не удаляют чужие данные. Не запускайте `schema.sql`, `seed.sql` или `benchmark.sql` второй раз в той же БД. Полные результаты и ограничения: [отчёт ЛР8A](../docs/lab8a/README.md).
