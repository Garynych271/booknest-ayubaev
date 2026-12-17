# ЛР11: контейнеризация BookNest

Ветка `lab-11/docker` основана на `lab-10/integration`. Реализация: [Dockerfile API](../../backend/Dockerfile), [Dockerfile клиента](../../booknest-web/Dockerfile), [Nginx](../../booknest-web/nginx.conf), [Compose](../../docker-compose.yml), [CI](../../.github/workflows/checks.yml). Два `.dockerignore` исключают секреты, зависимости и тестовые каталоги из контекстов сборки.

| Требование силлабуса | Статус на 16.12.2026 |
| --- | --- |
| Node → Nginx multi-stage, backend Python 3.12 от непривилегированного пользователя, порядок слоёв | Реально собрано; web 48,7 MB; API работает как uid 10001 |
| `db`, `api`, `web`, PostgreSQL 17, именованный том, restart policy | Реально запущены; запись сохранена после `down`/`up` |
| Healthcheck БД и API, запуск API только после healthy DB | Проверено по `compose up` и `ps`: db/api healthy до запуска web |
| Alembic `upgrade head` автоматически перед Uvicorn | Проверено по логам и `alembic_version=003_user_auth` |
| Nginx: `/api/v1` и auth, `/docs`, SPA `try_files` | Реальные HTTP 200/401; прямой переход и reload 200/200 |
| Один опубликованный порт web, без портов API/DB | Реальный `compose ps`: только `127.0.0.1:18080->80/tcp` |
| `.env` с параметрами/секретами, без секретов в Git | Шаблон и игнорирование проверены; для аудита использовались временные переменные окружения, не файл `.env` |
| CI на каждый PR, включая зависимые base-ветки | Workflow без branch-фильтра; статус GitHub Actions появится только после публикации PR |
| Размер web-образа <100 МБ | **48 744 804 байта**, проверено `docker image inspect` |
| Запуск с нуля, миграции, таблицы, сохранность данных, сценарий пользователя | Реально проверены на отдельном учебном проекте; подробности ниже |

[Фактические Docker-проверки](live-checks.md) дополнили первоначальные [статические проверки](checks.md). В Edge пройден полный пользовательский сценарий через Nginx, `pageerror` 0. Сохранены **9 настоящих PNG**:

![Пустой каталог на новой БД](screenshots/01-empty-catalog.png)
![Созданная книга](screenshots/04-book-created.png)
![Выданная книга](screenshots/07-loan-issued.png)
![Возвращённая книга](screenshots/08-loan-returned.png)
![Прямая ссылка после обновления](screenshots/09-spa-direct-refresh.png)

Остальные изображения: `02-member-registered.png`, `03-book-create-form.png`, `05-book-edited.png`, `06-loan-form.png` в том же каталоге. Токены и пароли на изображениях отсутствуют. **Открыто:** зелёный pytest на текущей ветке, запуск пяти дефектов практики 14 с фактическими симптомами и замерами, реальный статус GitHub Actions после PR. ЛР11 функционально подтверждена локально, но полный комплект сдачи ещё не закрыт.

Для завершения после повторного восстановления Docker Desktop: запустить backend pytest с тестовым CORS-origin из host env, проверить пять изолированных дефектов и время сборки согласно [практике 14](../practices/practice-14.md). После разрешения публикации PR дождаться реального зелёного CI; до этого не утверждать, что CI прошёл.
