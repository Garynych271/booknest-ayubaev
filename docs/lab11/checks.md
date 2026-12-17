# Фактические проверки, 16.12.2026

| Команда/проверка | Результат |
| --- | --- |
| `docker --version` | Docker CLI 27.4.0 |
| `docker compose version` | v2.31.0-desktop.2 |
| `docker info --format '{{.ServerVersion}}'` | Ошибка: `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified` |
| Повторная проверка Docker | Без повышения прав: `Access is denied`; с повышением прав запрос завис и был остановлен. `com.docker.service` имеет статус `Stopped`. Engine по-прежнему недоступен. |
| `docker compose config --quiet` | exit 0 с временными **фиктивными значениями только для проверки синтаксиса** в окружении процесса |
| `docker compose -f docker-compose.yml -f docs/lab11/cases/NN-*.yml config --quiet` | exit 0 для каждого из 5 вариантов |
| Разбор `.github/workflows/checks.yml` через установленный `js-yaml` | Обнаружены jobs `backend`, `frontend` и триггер `pull_request` |
| Ruff локально, `python -m ruff check . --no-cache` | `All checks passed!` |
| pytest локально | **Не запустился**: найденная `.venv` на Python 3.11.1 не содержит `sqlalchemy` (`ModuleNotFoundError`). Код backend в ЛР11 не менялся; исторические 41/41 ЛР10 не выдаются за новый прогон. |
| `npm run typecheck` / `npm run lint` | exit 0 / exit 0 |
| `npm test` | 11 файлов, 38/38 тестов пройдено |
| `npm run build` | exit 0, Vite 8.3.4; 177 модулей |

Docker Engine не был запущен и системные настройки не изменялись. Поэтому `docker compose up`, миграции в контейнере, healthcheck, сохранение данных в томе, Nginx, прямые ссылки SPA, размер frontend-образа, сравнение времени сборок, реальные `ps/logs/exec/images/system df`, сценарий пользователя и CI на GitHub **не проверены**. PNG-скриншотов контейнерных сценариев: **0**. Файлы-фикстуры практики 14 прошли только проверку структуры; фактических симптомов нет.

После восстановления Docker Desktop на следующий день выполнены дополнительные реальные проверки; их результаты и оставшиеся ограничения приведены в [live-checks.md](live-checks.md). Этот файл сохраняет первоначальный журнал доступности инструментов.
