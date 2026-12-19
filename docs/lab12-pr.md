# ЛР12: BookNest на Azure VM с HTTPS

BookNest развёрнут по адресу <https://booknest-ayubaev.francecentral.cloudapp.azure.com/>. Host Nginx терминирует TLS и проксирует только на loopback web-контейнера; API и PostgreSQL доступны лишь во внутренней Docker-сети.

## Изменения

- Production Compose-overlay с ротацией журналов и server-only генератор `.env` с новыми случайными секретами.
- Nginx-конфигурация для Azure-домена, HTTP→HTTPS через Certbot; сертификат и его продление проверены.
- Скрипт `pg_dump` → `pg_restore` в отдельную БД с автоматической сверкой данных.
- [Runbook](deployment.md), [отчёт с доказательствами](lab12/README.md), 8 PNG и реальный Lighthouse JSON/HTML.

## Проверки

Публичный HTTPS 200, HTTP 301, TLS verify 0; внешний каталог 200, прямой SPA reload 200/200. Edge-сценарий регистрации, входа, создания/редактирования книги, выдачи и возврата прошёл без ошибок страницы. Повторное развёртывание `git pull --ff-only` → `compose up -d --build` подтвердило новый заголовок `nosniff`. После reboot DB/API healthy, HTTPS/API 200. Дамп 18 336 байт восстановлен в отдельную БД, счётчики **31|13|21** совпали. Мобильный Lighthouse: Performance **95**, Accessibility **100**.

![Публичный каталог](lab12/screenshots/01-public-catalog.png)
![Созданная книга](lab12/screenshots/04-public-book-created.png)
![Возврат](lab12/screenshots/07-public-loan-returned.png)
![Прямой переход](lab12/screenshots/08-public-spa-reload.png)

## Самопроверка и ограничения

- [x] HTTPS, redirect, контейнеры, миграции, демо-данные, две роли, backup/restore, повторное развёртывание, автозапуск и runbook.
- [x] `.env`, ключ SSH и пароли не добавлены в Git; Docker-порт web только на loopback, API/DB без публикации.
- [ ] Владелец VM должен независимо сверить SSH host key через Azure и передать демо-пароли преподавателю безопасным способом.
- [ ] Проверка на устройстве преподавателя и его приёмка.

Известные технические ограничения: backup пока на той же VM, Certbot-аккаунт без email, `npm ci` сообщает о 13 уязвимостях. Дополнительные задания CI-deploy, uptime-сервис и ежедневный off-site backup не заявлены выполненными. Head: `lab-12/deploy`; зависимая base: `lab-11/docker`. PR не создавался.
