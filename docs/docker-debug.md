# Практика 14: диагностика Docker Compose

Оригинальные пять конфигураций `demo/14-docker` преподавателя в репозитории отсутствуют. Файлы в [lab11/cases](lab11/cases/) — **самостоятельно подготовленные изолированные учебные варианты**, не материалы преподавателя. Ни один не включён в рабочий `docker-compose.yml`.

На 16.12.2026 Docker CLI 27.4.0 и Compose 2.31.0 доступны, но Engine не отвечает: `docker info` возвращает `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`. Поэтому пять YAML-вариантов прошли только `docker compose config --quiet` (exit 0); ни один дефект не запускался. Симптомы ниже — **ожидаемые для демонстрации, а не наблюдения**. Время сборки и реальные логи не получены.

| Вариант | Ожидаемый симптом, не подтверждён | Причина | Исправление в рабочей конфигурации |
| --- | --- | --- | --- |
| `01-localhost.yml` | API не подключится к PostgreSQL | Внутри API `localhost` указывает на сам контейнер | В `docker-compose.yml` используется имя `db` |
| `02-start-race.yml` | Первая попытка миграции упадёт до готовности БД | `service_started` не ожидает `pg_isready`; учебная БД задержана на 15 с | Healthcheck БД и `condition: service_healthy` |
| `03-no-volume.yml` | Данные исчезнут после `down` и пересоздания контейнера | Том БД сброшен в учебном overlay | `postgres_data:/var/lib/postgresql/data` |
| `04-no-spa-fallback.yml` | Обновление `/books/42` даст 404 от Nginx | Нет возврата `index.html` на клиентском маршруте | `try_files $uri $uri/ /index.html` |
| `05-bad-cache.yml` | Повторная сборка после правки кода будет медленнее | `COPY . .` предшествует `pip install` и инвалидирует слой зависимостей | `COPY requirements.txt` и `pip install` до копирования исходников |

Каждый вариант следует запускать **только** с отдельным именем проекта, после проверки `docker compose -p ИМЯ config` и отсутствия одноимённых контейнеров/томов. Пример для варианта 1: `docker compose -p booknest-lab11-case1 -f docker-compose.yml -f docs/lab11/cases/01-localhost.yml up --build`. Для остальных вариантов заменяется только имя проекта и имя файла. Рабочий стек запускается без `-f docs/lab11/cases/...`.

После запуска Engine нужно сохранить реальные `ps`, `logs api`, `logs db`, `exec api sh`, `exec db psql`, `docker images`, `docker system df` и время повторных сборок. Проверять сохранность через `down` (без `-v`) и `up`; `down -v` допустим **только** после проверки полного имени одноразового учебного проекта и его тома. До выполнения этих действий практика не зачтена.
