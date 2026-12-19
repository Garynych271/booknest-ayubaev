# ЛР12: публичное развёртывание BookNest

Дата проверки: **19.12.2026**. Публичный адрес: <https://booknest-ayubaev.francecentral.cloudapp.azure.com/>. Окружение: Azure VM Ubuntu 24.04, Docker Engine 29.10.2 / Compose 5.8.1, Nginx, PostgreSQL 17, Certbot 5.12.1. Пошаговая инструкция эксплуатации: [deployment.md](../deployment.md).

Краткие выдержки и нормализованная сводка выполненных команд: [checks.md](checks.md). Это журнал результатов, не имитация терминальных скриншотов.

| Обязательное требование | Фактический результат / доказательство |
| --- | --- |
| Публичный HTTPS и HTTP→HTTPS | Внешний `curl`: HTTP **301** с `Location: https://...`; HTTPS **200**, `ssl_verify_result=0`. Сертификат Let's Encrypt до **19.03.2027** |
| Полный сценарий и внутренние SPA-ссылки | Edge/Playwright по публичному HTTPS: регистрация, вход librarian, создание/редактирование книги, вход member, выдача/возврат, выход; прямой переход/reload **200/200**, `pageerror=0`. [8 PNG](screenshots/) |
| Миграции, данные, две роли | `alembic_version=003_user_auth`; 30 книг из синтетического seed, затем создана одна книга в браузере; два демо-пользователя `member`/`librarian` подтверждены SQL. Пароли только на VM, mode 600 |
| Повторное развёртывание | `git pull --ff-only` с `76f9d26` до `d1a577a`, `compose up -d --build`, web пересоздан, db/api healthy. Новый `X-Content-Type-Options: nosniff` виден по HTTPS |
| Резервирование и восстановление | `pg_dump -Fc`: **18 336 байт** в `~/booknest-backups/`; `pg_restore` в отдельную `booknest_restore_20261219175805_68b0`; книги/пользователи/выдачи **31|13|21** в обеих БД |
| Безопасность VM и конфигурация | SSH по ключу; `passwordauthentication no`; UFW разрешает `OpenSSH`, `Nginx Full`; web слушает только `127.0.0.1:8080`, API/DB не опубликованы. Внешние TCP-подключения к 8080/8000/5432 завершились тайм-аутом (`curl` exit 28) |
| Секреты и журналы | Новый серверный `.env` mode **600**, Git его игнорирует; отдельный production `SECRET_KEY`; `docker inspect` подтвердил `json-file`, `max-size=10m`, `max-file=3` |
| Автозапуск и сертификат | `docker`, `nginx`, `snap.certbot.renew.timer` включены и активны; `certbot renew --dry-run`: **all simulated renewals succeeded**. После реального reboot HTTPS/API 200, DB/API healthy |
| Runbook | [Подготовка, запуск, обновление, backup/restore и диагностика](../deployment.md) с точными командами |

Мобильный Lighthouse 12.8.2 по публичному `/books` на Edge: **Performance 95/100**, **Accessibility 100/100**, FCP **2,2 с**, LCP **2,2 с**, CLS **0,042**, `runWarnings=[]`. Это один настоящий замер, не гарантия постоянной оценки. [JSON](lighthouse-public.report.json) и [HTML](lighthouse-public.report.html).

## Скриншоты

![Публичный каталог](screenshots/01-public-catalog.png)
![Регистрация](screenshots/02-public-registration.png)
![Вход библиотекаря](screenshots/03-librarian-session.png)
![Созданная книга](screenshots/04-public-book-created.png)
![Изменённая книга](screenshots/05-public-book-edited.png)
![Выдача](screenshots/06-public-loan-issued.png)
![Возврат](screenshots/07-public-loan-returned.png)
![Прямой переход после reload](screenshots/08-public-spa-reload.png)

## Ограничения

- Отпечаток SSH при первоначальном подключении был принят **без независимой сверки** через Azure. Эту проверку должен завершить владелец VM; она не подменяется успешным подключением.
- Демонстрационные пароли не публикуются в README вопреки буквальному пункту методички о тестовых учётных данных: это противоречило бы требованию не раскрывать секреты на публичном сервисе. Имена аккаунтов указаны; пароли передать преподавателю отдельно по защищённому каналу из `/home/azureuser/.booknest-demo-credentials`.
- Дамп находится на той же VM, не является off-site backup. Автоматическое ежедневное резервирование и внешняя проверка uptime не реализованы (дополнительные задания).
- Certbot-аккаунт зарегистрирован без email; автоматический timer и dry-run работают, но уведомления об истечении не придут. Установить контактный email вручную.
- Сборка `npm ci` предупредила о **13 уязвимостях зависимостей** (9 moderate, 2 high, 2 critical). Это унаследованное состояние ЛР11; зависимости не обновлялись в рамках развёртывания.
- Показ работающего приложения на устройстве преподавателя, передача демо-паролей и приёмка остаются ручными. PR не создавался.
