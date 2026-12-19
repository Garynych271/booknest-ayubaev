# Выдержки из реальных проверок, 19.12.2026

Значения ниже сняты с Azure VM и с внешнего клиента. Секреты и токены не сохранялись. Полные Lighthouse-отчёты лежат рядом с этим файлом; браузерные PNG — в `screenshots/`.

```text
DNS A: booknest-ayubaev.francecentral.cloudapp.azure.com -> 20.43.37.111
curl -I http://.../: HTTP/1.1 301 Moved Permanently
Location: https://booknest-ayubaev.francecentral.cloudapp.azure.com/
curl -I https://.../: HTTP/1.1 200 OK
GET https://.../api/v1/books: 200 application/json, ssl_verify_result=0
GET https://.../books/42: 200, ssl_verify_result=0
```

```text
Compose: db healthy, api healthy, web Up
Ports: db 5432/tcp; api 8000/tcp; web 127.0.0.1:8080->80/tcp
Migration: 003_user_auth
LogConfig: json-file, max-size=10m, max-file=3
.env: ignored by Git, mode 600
Demo roles: booknest-librarian-demo@example.com|librarian;
            booknest-member-demo@example.com|member
```

```text
Browser/Edge: catalog HTTPS 200; registration success; librarian login success;
book create /books/BN-31; book edit success; loan issue /loans/21;
loan return success; SPA direct/reload 200/200; page errors 0.
```

```text
git pull --ff-only: 76f9d26..d1a577a, Fast-forward
compose up -d --build: db Running/Healthy; api Running/Healthy; web Recreated/Started
nginx -t inside web: successful
After update and reboot: X-Content-Type-Options: nosniff; catalog_total=31
External 8080/8000/5432: curl exit 28 (timeout for each)
```

```text
backup=/home/azureuser/booknest-backups/booknest-20261219T175805Z.dump
bytes=18336
restore_db=booknest_restore_20261219175805_68b0
books|users|loans=31|13|21 (source and restored database match)
```

```text
Certbot: certificate successfully received, expires 2027-03-19
certbot renew --dry-run: Congratulations, all simulated renewals succeeded
docker, nginx, snap.certbot.renew.timer: enabled and active
After reboot: uptime -p = up 0 minutes; db/api healthy;
HTTPS 200 (ssl_verify_result=0); API 200
```

Время Lighthouse: `2026-12-19T18:03:31Z`; конфигурация `formFactor=mobile`, `screenEmulation.mobile=true`; Performance 95, Accessibility 100, `runWarnings=[]`.
