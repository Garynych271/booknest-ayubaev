# ЛР9: JWT-аутентификация и авторизация

Проверено 16.12.2026. Ветка `lab-9/auth`, база приложения `booknest_lab9`, отдельная тестовая `booknest_lab9_test` на локальном PostgreSQL 17. Использованы Python 3.12, FastAPI, SQLAlchemy, Alembic, Edge/Playwright, React/Vite/TypeScript. Базы созданы специально для этой работы; пользовательские БД не затрагивались.

## Реализация

| Требование | Результат |
| --- | --- |
| Регистрация, вход, refresh, me | `/api/v1/auth/register`, `/token` (OAuth2 form), `/refresh`, `/me`; 201/200, 409 занятого e-mail, 422 политики пароля/подмены роли, одинаковый 401 при ошибке входа. |
| Пароли и JWT | bcrypt/passlib, HS256, ровно пять claims; access 20 мин и refresh 7 дней по умолчанию. Для демонстрации временно выставлялись 30 с. `SECRET_KEY` обязателен из окружения. |
| Роли | Публичное чтение каталога; изменения книг/авторов только librarian. Member выдаёт и возвращает собственные книги, ID берётся из токена. Librarian видит все выдачи. |
| Владение | `GET /loans/{id}` и возврат чужой выдачи дают 404, подмена `user_id` в теле даёт 422. Конкурентная выдача последнего экземпляра сохранила 201/409. |
| Клиент | Реальные вход/регистрация и защищённые маршруты; Bearer и однократный refresh в `api/client.ts`; выход, редирект при 401, скрытие действий по роли. Каталог Open Library и учебные mock-формы ЛР6B не переводились на backend: это объём ЛР10. |
| CORS | Только origins из `CORS_ORIGINS`; разрешённый preflight 200, чужой origin 400. |

## Матрица прав

Каждая ячейка: ожидаемый / фактический код, подтверждено 18 параметризованными случаями в `backend/tests/test_api.py`.

| Операция | Гость | Member | Librarian |
| --- | ---: | ---: | ---: |
| `POST /authors` | 401 / 401 | 403 / 403 | 201 / 201 |
| `PATCH /authors/{id}` | 401 / 401 | 403 / 403 | 200 / 200 |
| `DELETE /authors/{id}` | 401 / 401 | 403 / 403 | 204 / 204 |
| `POST /books` | 401 / 401 | 403 / 403 | 201 / 201 |
| `PATCH /books/{id}` | 401 / 401 | 403 / 403 | 200 / 200 |
| `DELETE /books/{id}` | 401 / 401 | 403 / 403 | 204 / 204 |

## Проверки

| Проверка | Фактический результат |
| --- | --- |
| Ruff `app tests tools alembic` | 0 ошибок |
| pytest на PostgreSQL `booknest_lab9_test` | 32/32; 2 предупреждения зависимостей Starlette/python-multipart |
| TypeScript и ESLint | exit 0, предупреждений ESLint нет |
| Vitest | 35/35, 10 файлов |
| Vite production build | exit 0, 177 модулей |
| Реальный HTTP к запущенному FastAPI | [32/32 сценария](live-http.json), включая 401/403/404/409/422, CORS 400, истечение access 30 с и refresh 200 |
| Alembic | [на пустой БД upgrade до 003, downgrade -1, повторный upgrade](migration-cycle.txt); после отката полей нет, после применения есть `role`/`password_hash` |
| Edge/Playwright | [11 настоящих PNG](browser-results.json), 401/403/404/201 в Swagger; форма регистрации/входа, защищённый маршрут, refresh 200 после 30 с и редирект после неудачного refresh |

Сетевые записи `browser-results.json` содержат только путь, метод и статус. Реальные тела ответов и коды видны в кадрах Swagger. Моки Open Library/локальных форм не выдаются за ответы backend. Скрипты воспроизведения: `backend/tools/verify_auth_live.py` и `backend/tools/capture_lab9.mjs`; последний использует локальный Edge и, при наличии, сохранённые во временном каталоге Swagger UI assets (иначе нужен доступ к CDN). В скриншотах нет действующих токенов: снята только таблица ответа, а значения полей окна авторизации скрыты при захвате.

## Скриншоты

Регистрация, вход и защищённый маршрут React:

![Форма регистрации](screenshots/registration-form.png)
![Успешная регистрация](screenshots/registration-success.png)
![Форма входа](screenshots/login-form.png)
![Защищённый маршрут](screenshots/protected-route.png)

Авторизация и разграничение прав в Swagger UI:

![Авторизация Swagger, поля скрыты](screenshots/swagger-authorized-redacted.png)
![401 без токена](screenshots/swagger-401.png)
![403 для member](screenshots/swagger-403.png)
![201 для librarian](screenshots/swagger-librarian-201.png)
![404 чужой выдачи](screenshots/swagger-foreign-loan-404.png)

Refresh и отказ при недействительном refresh:

![Маршрут после refresh](screenshots/refresh-protected-route.png)
![Редирект после неудачного refresh](screenshots/failed-refresh-login.png)

## Запуск и ограничения

Инструкция конфигурации и миграций: [backend/README.md](../../backend/README.md). Для фронтенда задать `VITE_BOOKNEST_API_URL` и совпадающий origin в `CORS_ORIGINS`. Роль librarian выдаётся только доверенным администратором БД после регистрации, не через публичный endpoint. Seed-пользователи ЛР8A не имеют пароля и не могут войти до отдельной процедуры назначения учётных данных.

15-пунктный [аудит безопасности](../security-review.md) отмечает два открытых пункта: HTTPS-конфигурация относится к будущему развёртыванию, rate limiting `/auth/token` пока отсутствует. Оригинальный преподавательский `vuln-lab` не предоставлен, поэтому его четыре атаки не заявляются выполненными; результаты на изолированных локальных примерах описаны в [практике 12](../practices/practice-12.md). Для защиты остаётся показать проект преподавателю. Сохраняемые в `sessionStorage` токены доступны JavaScript при XSS; HttpOnly-cookie и отзыв токенов не входят в обязательную часть ЛР9.
