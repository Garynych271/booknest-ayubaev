# Практика 8. Маршруты и форма выдачи

Цель: собрать доступную форму с Zod, React Hook Form и обратной связью по клиентским и серверным ошибкам. Проверка 16.12.2026 (Asia/Qyzylorda): Edge 159.0.4402.55, Playwright. Воспроизведение: `node tools/week8-browser.mjs`; фактический журнал: [browser-results.json](evidence/week8/browser-results.json).

| Требование силлабуса | Статус и доказательство |
| --- | --- |
| `/books`, `/books/:bookId`, `/books/new`, `*`, общий layout через `Outlet` | Подтверждено: `booknest-web/src/app/App.tsx`, `AppLayout.tsx`; браузерный сценарий direct Open Library detail URL и [снимок](evidence/week8/screenshots/direct-book-detail.png), [404](evidence/week8/screenshots/not-found.png). Для настоящей книги используется ID `OL109524W`; число `42` в методичке является примером динамического сегмента, но не ID Open Library. |
| Zod: обязательность, длины, e-mail, положительный ID, две даты | Подтверждено: `booknest-web/src/shared/validation/loanSchema.ts`; 5 тестов `booknest-web/tests/loan-form.test.tsx`; [клиентские ошибки](evidence/week8/screenshots/loan-client-errors.png). |
| `.refine` и ошибка на `dueDate`; тип через `z.infer` | Подтверждено: `loanSchema.ts`; [межполевая ошибка](evidence/week8/screenshots/loan-cross-field.png). |
| RHF + `zodResolver`, `mode: 'onBlur'`; `aria-describedby`, `aria-invalid`, `role="alert"` | Подтверждено: `booknest-web/src/features/loans/LoanForm.tsx`, `FieldErrorText.tsx`; Edge-сценарий проверил связанную ошибку email и поля даты. |
| Кнопка заблокирована при отправке, текст «Сохраняем…» | Подтверждено: `LoanForm.tsx`; Edge проверил `disabled` и текст во время обоих запросов к локальной заглушке. |
| 422 `detail` на полях, 409 на выборе книги, общая ошибка | Подтверждено для **контролируемого локального mock API**: `booknest-web/src/api/loans.ts`; [422](evidence/week8/screenshots/loan-mock-422.png), [409](evidence/week8/screenshots/loan-mock-409.png). Настоящих HTTP-ответов 422/409 нет: backend относится к W9. |
| Успех: `useNavigate` к созданной записи, повторное открытие | Подтверждено: `LoanForm.tsx`, `LoanDetailsPage.tsx`; Edge создал `LN-*`, перезагрузил детали, проверил локальную 404; [созданная выдача](evidence/week8/screenshots/loan-created.png). |
| Фильтры каталога через `useSearchParams`, состояние в ссылке | Подтверждено: `booknest-web/src/pages/CatalogPage.tsx`, `features/catalog/searchParams.ts`; Edge открыл прямой URL с `q=Solaris&genre=science-fiction&page=2` и сверил поля. Исторический сценарий новой вкладки: `docs/lab6b/browser-results.json`. |
| Самостоятельная часть: единая форма создания/редактирования книги | Подтверждено ранее в ЛР6B: `booknest-web/src/features/book-form/BookForm.tsx`, `pages/BookFormPage.tsx`, `docs/lab6b/browser-results.json` (предзаполнение и сохранение под тем же ID). Форма **выдачи** отдельная: это иной ресурс, она не подменена формой книги. |
| Challenge: защита несохранённых данных через `isDirty` и блокировку навигации | Подтверждено: `booknest-web/src/shared/hooks/useUnsavedChangesGuard.tsx`, `shared/components/UnsavedChangesPrompt.tsx`; Edge проверил «остаться» и «уйти», [снимок диалога](evidence/week8/screenshots/loan-unsaved-guard.png). Также есть `beforeunload` для перезагрузки. `window.confirm` не используется. |

## Методика и ограничения

`tools/week8-browser.mjs` запускает локальный Vite, Edge в headless-режиме, вводит данные в настоящем UI, проверяет DOM/URL и сохраняет полноразмерные снимки. Итог: **6/6 сценариев**, 0 `pageerror`, 0 ошибок консоли. Прямой переход к `OL109524W` вызвал настоящий запрос Open Library с кодом **200** (URL и код в JSON). Ответы 422/409, создание выдачи и 404 для неё имитирует **локальный адаптер с localStorage**, без HTTP-запроса: вкладка Network не покажет их тело. Для демонстрации настоящего серверного POST нужен учебный endpoint преподавателя или backend W9; они сейчас отсутствуют. Заявлять реальный HTTP 422 нельзя.

Дополнительный Edge-тест доступности: [журнал](evidence/week8/accessibility-results.json), [снимок](evidence/week8/screenshots/loan-keyboard-error.png). Tab прошёл `reader → email → book`; после blur email получил `aria-invalid="true"`, `aria-describedby="loan-email-error"`, сообщение имеет `role="alert"`. На 375 px горизонтального overflow не было, ошибок консоли и страницы не было. Полный проход скринридером и устная демонстрация не выполнялись.

Проверка устной защиты: показать схему, правило `dueDate > issuedAt`, `setError` по `detail`, блокировку кнопки, ссылку с фильтрами, прямую ссылку на реальный `OL*` ID и различие mock/HTTP. Скриншоты не заменяют личную демонстрацию преподавателю.
