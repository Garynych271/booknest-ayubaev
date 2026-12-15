# СРС недели 8. Мои книги, формы и 404

Проверено 16.12.2026: Edge 159 + Playwright. [Фактический журнал](browser-results.json), воспроизведение `node tools/week8-homework-browser.mjs`. Для снимков списка в `localStorage` помещены **две контролируемые записи**; это не ответ Open Library. Создание и редактирование работают через прежний локальный mock CRUD, а не через настоящий backend.

| Пункт домашнего задания лекции 8 | Статус и доказательство |
| --- | --- |
| «Мои книги» с фильтром в URL | Подтверждено: `booknest-web/src/pages/WishlistPage.tsx`, `tests/wishlist-filter.test.tsx` (2/2); Edge открыл `/wishlist?q=Solaris` в новой вкладке с тем же результатом. [Светлая 375](screenshots/my-books-light-375.png), [тёмная 1440](screenshots/my-books-dark-1440.png). |
| Одна форма создания и редактирования | Подтверждено: прежний `features/book-form/BookForm.tsx` в режимах create/edit; Edge создал `BN-*`, открыл edit с предзаполнением, сохранил под тем же ID. [Создание](screenshots/book-create-1440.png), [редактирование](screenshots/book-edit-prefilled-1440.png). |
| 404 с осмысленной навигацией | Подтверждено: прежний `pages/NotFoundPage.tsx`, прямая неизвестная ссылка и возврат в каталог. [Снимок](screenshots/not-found-375.png). |
| Самопроверка frontend-раздела 20 | Ниже приведены все 24 пункта с отметками; устные навыки не выдаются за автоматически доказанные. |

Edge: **4/4 сценария**, 0 `pageerror`, 0 ошибок консоли, горизонтальный overflow 0 на проверенных 375/1440 px. Создание и редактирование проверены в браузере после реального ввода; фикстура применялась только к wishlist. Устная защита и приёмка преподавателем не выполнены.

## Самопроверка раздела 20: frontend

Отметка `[x]` означает наличие указанного кода или сохранённой проверки, но не заменяет устного объяснения. `[ ]` означает, что личное действие не подтверждено. Backend, БД и следующие разделы чек-листа относятся к дальнейшим неделям.

### Основы веба

- [ ] Объяснить путь URL → отрисовка: требуется устный ответ; материалы в `docs/week1-report.md` в отдельной ветке.
- [ ] Прочитать Network и установить причину сбоя: практики 1 и 7 содержат измерения, но устная диагностика не проверена.
- [ ] Назвать сценарии кодов 200/201/204/301/400/401/403/404/409/422/500: тесты покрывают часть кодов, полный устный перечень не подтверждён.
- [ ] Различить статику, SPA, SSR: отчёт недели 1 существует в отдельной ветке, устное объяснение не проверено.
- [x] Выполнить `curl` и прочитать ответ: реальные команды и вывод сохранены в `docs/week1-report.md` ветки `feature/week1-report`; перед PR проверить доступность файла в base.

### Разметка и стили

- [x] Валидный семантический HTML: ЛР1, `docs/lab1/validator/` (0 ошибок для исходных трёх страниц). Текущий React DOM отдельно W3C не проверялся.
- [x] Форма с нативной валидацией: исходный `loan.html` ЛР1. Новые React-формы используют Zod и `noValidate`, что следует отличать на защите.
- [ ] Полный проход нынешнего интерфейса клавиатурой: прежний smoke-check ЛР1 не покрывает новые страницы W8.
- [ ] Посчитать специфичность и предсказать правило: исходный `broken.css` преподавателя отсутствует, навык проверяется вручную.
- [x] Mobile-first Flexbox/Grid: `booknest-web/src/styles/`, `docs/lab2/README.md`, браузерные снимки этой СРС.
- [x] Тёмная тема через токены: `booknest-web/src/styles/tokens.css`, `ThemeProvider.tsx`, [тёмный снимок](screenshots/my-books-dark-1440.png).

### JavaScript и асинхронность

- [x] Преобразование без мутации: `booknest-web/src/shared/lib/preferences.ts` и исторические тесты ЛР3.
- [x] Делегирование событий: историческая ESM ЛР3, `docs/practices/practice-4.md` и его CDP-доказательство.
- [x] `async/await` с ошибками: `booknest-web/src/api/client.ts`, `api/books.ts` и тесты API.
- [x] Различение network и HTTP: `api/client.ts`, `features/books/useBooks.ts`, сценарии в `docs/lab6a/README.md`.
- [x] Loading/success/empty/error без зависшего индикатора: `shared/hooks/useFetch.ts`, `docs/lab6a/README.md`.
- [x] Abort и debounce против гонок: `shared/hooks/useDebounce.ts`, `useFetch.ts`, `docs/practices/evidence/practice-7-evidence.json` (6 против 1).

### React

- [x] Декомпозиция и владельцы состояния: `docs/lab5/components.md`, `booknest-web/src/app/App.tsx`.
- [x] Иммутабельное обновление: `shared/lib/preferences.ts` (`toggleWishlist`) и тесты ЛР5.
- [x] Корректные зависимости и cleanup: `shared/hooks/useFetch.ts`; ESLint `react-hooks/exhaustive-deps` и тесты ЛР6A.
- [x] Собственный хук + API-слой: `features/books/useBooks.ts`, `shared/hooks/useFetch.ts`, `api/client.ts`.
- [x] Вложенные маршруты, параметры, 404: `app/App.tsx`, `AppLayout.tsx`, [404](screenshots/not-found-375.png).
- [x] Схемная форма и ошибки по полям: `features/book-form/BookForm.tsx`, `features/loans/LoanForm.tsx`, `docs/practices/practice-8.md`.
- [x] Типизированные props, state и API без `any`: `src/types.ts`, `shared/validation/`, `npm run typecheck` и `npm run lint` (итоговые результаты в PR-описании).

Ручная демонстрация: открыть копию URL `/wishlist?q=Solaris`, показать create/edit и 404, затем пройти новый интерфейс клавиатурой и объяснить пункты `[ ]`. Для настоящего HTTP POST/422/409 потребуется учебный endpoint или будущий backend; локальный mock не подменяет такую проверку.
