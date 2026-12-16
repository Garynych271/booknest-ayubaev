# ЛР9: JWT-аутентификация BookNest и практика 12

Head `lab-9/auth`, рекомендуемый base `lab-8b/orm`. Публичный PR не создан. Работа добавляет серверную авторизацию на PostgreSQL к существующему FastAPI и только необходимые auth-экраны React; каталог Open Library и локальные формы сохранены без преждевременной интеграции ЛР10.

## Изменения

- Alembic 003: `users.role`, `users.password_hash`, существующий `is_active`; старым seed-пользователям пароль не придуман.
- bcrypt/passlib, JWT HS256 access/refresh, обязательный `SECRET_KEY`, регистрация, OAuth2 token, refresh и me.
- Роли member/librarian и проверка владения выдачей; изменяющие маршруты каталога закрыты, подмена `user_id` исключена.
- Ограниченный CORS, безопасные response models и актуальный `backend/openapi.json`.
- React вход/регистрация/выход, Bearer и однократный refresh в `api/client.ts`, реальные `RequireAuth` и роль-зависимые действия.
- 15-пунктный [security review](security-review.md), [практика 12](practices/practice-12.md), [полный отчёт ЛР9](lab9/README.md).

## Воспроизведение

1. Создать **отдельные пустые учебные PostgreSQL-БД** для приложения и тестов; не запускать миграции в пользовательской БД.
2. В `backend/` установить `requirements-dev.txt`, задать `DATABASE_URL`, новый стабильный `SECRET_KEY` и `CORS_ORIGINS` из [инструкции](../backend/README.md); выполнить `alembic upgrade head`.
3. Запустить `python -m uvicorn app.main:app`; проверить Swagger `/docs` и `/health`.
4. В `booknest-web/` задать `VITE_BOOKNEST_API_URL`, выполнить `npm ci` и `npm run dev`. Origin Vite должен совпадать с CORS backend.
5. Для тестов использовать отдельную `TEST_DATABASE_URL`, применить миграции и запустить Ruff/pytest; затем TypeScript/ESLint/Vitest/build.

## Результаты

| Проверка | Факт |
| --- | --- |
| Ruff / pytest на реальном PostgreSQL | 0 ошибок / 32 passed (2 предупреждения зависимостей) |
| TypeScript / ESLint / Vitest / Vite build | exit 0 / exit 0 / 35 passed / exit 0 |
| Live HTTP к FastAPI | [32/32 сценария](lab9/live-http.json) |
| Матрица прав | 18/18 комбинаций: гость 401, member 403, librarian 201/200/204 на шести изменяющих операциях |
| Alembic | [upgrade 003, downgrade -1, повторный upgrade](lab9/migration-cycle.txt) |
| Edge/Swagger | [11 PNG и сетевой журнал](lab9/browser-results.json); реальный refresh 200 после access TTL 30 с |

Скриншоты ключевых состояний (Swagger-кадры показывают только таблицу ответа, без Curl/Bearer):

![Регистрация](lab9/screenshots/registration-success.png)
![Вход](lab9/screenshots/login-form.png)
![Авторизация Swagger с закрытыми полями](lab9/screenshots/swagger-authorized-redacted.png)
![401](lab9/screenshots/swagger-401.png)
![403](lab9/screenshots/swagger-403.png)
![201 librarian](lab9/screenshots/swagger-librarian-201.png)
![404 чужой выдачи](lab9/screenshots/swagger-foreign-loan-404.png)
![Refresh и защищённый маршрут](lab9/screenshots/refresh-protected-route.png)

## Самопроверка и ограничения

- [x] Регистрация, единый ответ входа, bcrypt, OAuth2 password flow, refresh, me; role нельзя назначить через регистрацию.
- [x] JWT содержит только пять разрешённых claims, сервер проверяет подпись, expiry, type и актуальную роль пользователя.
- [x] Все изменения книг/авторов требуют librarian; выдача и возврат привязаны к субъекту токена; чужой loan скрыт через 404.
- [x] React добавляет Authorization в одном месте, скрывает недоступные действия и возвращает на `/login` при неудачном refresh.
- [x] Никакие действующие токены, пароли и секреты не включены в отчёты и скриншоты.
- [ ] Оригинальный преподавательский `vuln-lab` отсутствует; его атаки и исправления требуют предоставления стенда и ручной демонстрации.
- [ ] HTTPS-конфигурация развёртывания и rate limiting `/auth/token` остаются открытыми пунктами домашнего security checklist; публичное развёртывание до их закрытия не рекомендуется.
- [ ] Приёмка и устная защита преподавателем.

Сравнение с `main` до объединения зависимого PR ЛР8B включает предыдущие работы. Для отдельного review использовать base `lab-8b/orm`; не переписывать историю и не делать force push.
