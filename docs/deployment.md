# BookNest: эксплуатация на VPS

Публичный адрес: <https://booknest-ayubaev.francecentral.cloudapp.azure.com/>. Ветка: `lab-12/deploy`. Проверенная среда: Azure VM `20.43.37.111`, Ubuntu 24.04 LTS, Docker Engine 29.10.2, Compose 5.8.1, PostgreSQL 17, host Nginx и Certbot. Схема: интернет → host Nginx :80/:443 → `127.0.0.1:8080` → контейнер web → api → db. API и БД не имеют опубликованных портов.

## Подготовка сервера

1. Проверить A-запись домена и **независимо сверить SSH host key** через консоль Azure до передачи секретов. При первоначальной установке этой VM отпечаток был принят без независимой сверки; это открытое ограничение безопасности.
2. Войти по ключу: `ssh -i <путь-к-ключу> azureuser@20.43.37.111`. Не копировать закрытый ключ на сервер или в Git. Проверить `sudo sshd -T`, `sudo ufw status numbered`, `df -h /`. Парольный SSH-вход должен быть отключён; разрешены только SSH, HTTP и HTTPS. На проверенной VM `passwordauthentication no`, UFW — `OpenSSH` и `Nginx Full`.
3. Установить Nginx и включить UFW, если это ещё не сделано: сначала разрешить `OpenSSH`, затем `Nginx Full`, только потом включать firewall. Docker устанавливать из [официального apt-репозитория](https://docs.docker.com/engine/install/ubuntu/), пакеты `docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`; Certbot — `sudo snap install --classic certbot` по [инструкции Ubuntu](https://ubuntu.com/server/docs/how-to/security/obtain-tls-certificates/). На этой VM Nginx/UFW были подготовлены заранее, Docker/Certbot установлены в ходе ЛР12. Не добавлять `azureuser` в группу `docker`: команды выполняются через `sudo`.

## Первый запуск

```bash
git clone --branch lab-12/deploy --single-branch https://github.com/Garynych271/booknest-ayubaev.git /home/azureuser/booknest-ayubaev
cd /home/azureuser/booknest-ayubaev
bash deploy/init-env.sh
stat -c '%a %n' .env                  # 600 .env
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

`init-env.sh` создаёт `.env` только если его ещё нет, с независимыми случайными `POSTGRES_PASSWORD` и `SECRET_KEY`. Значения не выводятся и не коммитятся. Переменные: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `SECRET_KEY`, `WEB_PORT`; шаблон — корневой `.env.example`, назначение — таблица в [README](../README.md). Для этого host Nginx порт `WEB_PORT` должен оставаться `8080` и слушать только loopback. `CORS_ORIGINS='[]'` задан в Compose для same-origin работы. Контейнер api автоматически выполняет `alembic upgrade head` до запуска Uvicorn. `docker-compose.prod.yml` ограничивает журналы каждого сервиса тремя файлами по 10 MB.

Первоначальную конфигурацию host Nginx установить **до** Certbot:

```bash
sudo install -m 644 deploy/nginx-hash.conf /etc/nginx/conf.d/booknest-hash.conf
sudo install -m 644 deploy/host-nginx.conf /etc/nginx/sites-available/booknest
sudo ln -s /etc/nginx/sites-available/booknest /etc/nginx/sites-enabled/booknest
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email --redirect -d booknest-ayubaev.francecentral.cloudapp.azure.com
sudo certbot renew --dry-run
```

На проверенной VM Certbot выпустил сертификат до **19.03.2027**, а simulated renewal прошёл. Таймер `snap.certbot.renew.timer` включён. Использование `--register-unsafely-without-email` означает отсутствие уведомлений о сроке действия; добавьте рабочий email в аккаунт Certbot через защищённую административную процедуру. **Не перезаписывайте** после выпуска сертификата `/etc/nginx/sites-available/booknest` исходным HTTP-шаблоном: Certbot добавил туда TLS-директивы; изменения нужно объединять с действующим конфигом и проверять `nginx -t`.

Демонстрационные книги из `db/seed.sql` загружаются **один раз** в пустую БД после миграций:

```bash
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db \
  psql -U booknest -d booknest -v ON_ERROR_STOP=1 < db/seed.sql
```

В рабочей среде заведены две учётные записи: `booknest-member-demo@example.com` (member) и `booknest-librarian-demo@example.com` (librarian). Обе зарегистрированы через API; роль librarian назначена доверенным администратором БД, не публичной регистрацией. Их пароли находятся **только** в `/home/azureuser/.booknest-demo-credentials` (mode 600), вне репозитория; передавать преподавателю по защищённому каналу, не помещать в README/PR/скриншоты. Дополнительно браузерный тест зарегистрировал третьего временного пользователя. Публичный сервис учебный; не вводить реальные персональные данные.

## Обновление

```bash
cd /home/azureuser/booknest-ayubaev
git status -sb
git pull --ff-only origin lab-12/deploy
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -I https://booknest-ayubaev.francecentral.cloudapp.azure.com/books
```

`git pull` не должен перезаписывать локальные изменения: `.env` игнорируется и остаётся на месте. При старте API миграции запускаются автоматически. На ЛР12 после добавления `X-Content-Type-Options: nosniff` эти шаги выполнены: web пересоздан, DB/API остались healthy, новый заголовок виден по публичному HTTPS. Не применять `down -v` при обновлении. `sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml down` останавливает стек без удаления именованного тома; `up -d` поднимает его вновь.

## Резервная копия и восстановление

```bash
cd /home/azureuser/booknest-ayubaev
bash deploy/backup-restore-check.sh
```

Скрипт создаёт закрытый `pg_dump -Fc` в `~/booknest-backups/`, восстанавливает его в **новую** БД `booknest_restore_*` и сравнивает число книг, пользователей и выдач с исходной БД. Он не удаляет и не перезаписывает production БД. 19.12.2026 получен дамп **18 336 байт**; сравнение **31|13|21 = 31|13|21**. Это проверка восстановления, но файл остаётся на той же VM: для защиты от потери сервера нужна отдельная зашифрованная внешняя копия. Её автоматизация относится к дополнительному заданию и не заявлена выполненной.

При реальной аварии сначала сохранить текущий том/дамп, затем восстановить выбранный проверенный дамп в новую БД через `createdb` и `pg_restore`, сверить данные и только после этого переключать `POSTGRES_DB` в серверном `.env` и пересоздавать API. Не выполнять восстановление поверх работающей БД без отдельного плана. Тестовые БД `booknest_restore_*` можно удалить **только по точному имени** после проверки; production `booknest` и том не удалять.

## Диагностика

Первые три действия при недоступности: `sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml ps`, `sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=100 api web db`, `sudo nginx -t && sudo systemctl status nginx docker`. Затем проверить `curl -I` по HTTP/HTTPS, `sudo ufw status`, `sudo ss -ltnp`, `df -h /`, `sudo certbot certificates`, `sudo systemctl status snap.certbot.renew.timer`. API `/api/v1/books` должен отвечать через Nginx; `/health` доступен внутри контейнера. Для таблиц: `sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml exec db psql -U booknest -d booknest`, затем `\dt`. Не публиковать вывод `.env`, JWT, пароли и содержимое дампа.

После `sudo systemctl reboot` на этой VM Docker и Nginx стартовали автоматически; публичные HTTPS и API снова ответили 200, DB/API были healthy. Реальные результаты и скриншоты: [отчёт ЛР12](lab12/README.md).
