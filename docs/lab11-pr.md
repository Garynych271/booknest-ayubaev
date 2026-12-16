# ЛР11: Docker, Nginx, Compose и CI BookNest

## Изменения

- Backend Dockerfile: Python 3.12 slim, зависимости перед исходниками, непривилегированный пользователь, автоматический Alembic upgrade до запуска API.
- Frontend Dockerfile: multi-stage Node 22 → Nginx; SPA fallback и reverse proxy `/api/`.
- Compose: PostgreSQL 17 с именованным томом, healthcheck, зависимые сервисы, один внешний порт web, переменные окружения.
- PR-workflow без base-фильтра: Ruff/pytest на отдельной PostgreSQL-БД, TypeScript/ESLint/Vitest/build.
- Пять изолированных учебных дефектов и отчёт практики 14; это не файлы преподавателя.

## Проверки

Синтаксис рабочего Compose и пяти overlays: exit 0. Workflow разобран YAML-парсером. Ruff: pass. TypeScript, ESLint, Vitest 38/38 и Vite build: pass. Подробные результаты: [checks.md](lab11/checks.md).

**Блокер:** Docker Engine недоступен (`com.docker.service` остановлен; `docker info` не вернул версию сервера). Образы не собирались, размеры не измерялись, контейнеры не запускались, миграции/том/SPA/HTTP не проверены; PNG: 0. Локальный pytest не стартовал из-за отсутствия SQLAlchemy в найденной `.venv`. GitHub Actions ещё не запускался. Поэтому это **черновик PR, не утверждение о завершённой ЛР11**.

## Как проверить после запуска Engine

Заполнить корневой `.env` по [README](../README.md), запустить `docker compose -p booknest-lab11-audit up -d --build`, затем выполнить проверки из [отчёта ЛР11](lab11/README.md) и [практики 14](practices/practice-14.md). Использовать только специально созданный учебный проект; не удалять пользовательские тома. Скриншоты и логи добавить до публикации PR.

## Самопроверка

- [x] Docker/Compose/Nginx/CI конфигурация подготовлена и статически проверена.
- [x] `.env` игнорируется; в шаблоне нет действующих секретов.
- [ ] Реальный `up --build`, размер web <100 МБ, автоматические миграции и healthcheck.
- [ ] Сохранность данных, прямые SPA-ссылки, проксирование API и сценарий пользователя через Nginx.
- [ ] Пять дефектов с реальными симптомами/замерами, скриншоты и вход в контейнер БД.
- [ ] Успешный pytest на текущей ветке и зелёный GitHub Actions после PR.

Head: `lab-11/docker`, зависимая base: `lab-10/integration`. По регламенту силлабуса лабораторная в итоге сдаётся в `main`; пока предыдущие PR не объединены, сравнение с `main` включает их изменения. Push, PR и merge не выполнялись.
