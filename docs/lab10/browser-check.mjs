// One-off local audit. Install Playwright in ignored .audit-tools, not the app.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../.audit-tools/node_modules/playwright');
const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, 'screenshots');
const base = process.env.LAB10_WEB_URL;
const librarianEmail = process.env.LAB10_LIBRARIAN_EMAIL;
const librarianPassword = process.env.LAB10_LIBRARIAN_PASSWORD;
if (!base || !librarianEmail || !librarianPassword) throw new Error('Set LAB10_WEB_URL and demo librarian credentials');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: output, size: { width: 1280, height: 800 } } });
const page = await context.newPage();
const video = page.video();
const failures = [];
const responseErrors = [];
page.on('pageerror', error => failures.push(error.message));
page.on('response', response => { if (response.url().includes('/api/v1/') && response.status() >= 500) responseErrors.push(`${response.status()} ${new URL(response.url()).pathname}`); });
const screenshot = async name => page.screenshot({ path: join(output, `${name}.png`), fullPage: true });
const memberEmail = `lab10-${randomBytes(5).toString('hex')}@example.com`;
const memberPassword = `BookNest${randomBytes(8).toString('hex')}9`;
const title = `Integration ${randomBytes(4).toString('hex')}`;
const isbn = `978${String(BigInt(`0x${randomBytes(6).toString('hex')}`) % 10000000000n).padStart(10, '0')}`;
const steps = [];
try {
  await page.goto(`${base}/register`);
  await page.getByLabel('Электронная почта').fill(memberEmail);
  await page.getByLabel('Пароль').fill(memberPassword);
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await page.waitForURL('**/books');
  await page.getByRole('heading', { name: 'Каталог книг BookNest' }).waitFor();
  assert.match(await page.locator('h1').innerText(), /Каталог/);
  steps.push('member registration and catalog');
  await screenshot('01-member-catalog');

  await page.getByRole('link', { name: 'Профиль' }).click();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await page.getByLabel('Электронная почта').fill(librarianEmail);
  await page.getByLabel('Пароль').fill(librarianPassword);
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.waitForURL('**/books');
  await page.getByRole('link', { name: 'Новая запись' }).click();
  await page.getByLabel('Название').fill(title);
  await page.getByLabel('Автор').fill('Lab Ten Author');
  await page.getByLabel('ISBN').fill(isbn);
  await page.getByLabel('Год публикации').fill('2024');
  await page.getByLabel('Экземпляров').fill('1');
  await page.getByLabel('Описание').fill('Created through the real React and PostgreSQL API.');
  await screenshot('02-create-form');
  await page.getByRole('button', { name: 'Создать книгу' }).click();
  await page.waitForURL(/\/books\/BN-\d+$/);
  const bookPath = new URL(page.url()).pathname;
  await page.getByRole('heading', { name: title, exact: true }).waitFor();
  assert.equal(await page.locator('h1').innerText(), title);
  steps.push('librarian create book');
  await screenshot('03-created-book');

  await page.getByRole('link', { name: 'Редактировать запись' }).click();
  await page.getByLabel('Название').fill(`${title} edited`);
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await page.waitForURL(/\/books\/BN-\d+$/);
  await page.getByRole('heading', { name: `${title} edited`, exact: true }).waitFor();
  assert.equal(await page.locator('h1').innerText(), `${title} edited`);
  steps.push('librarian edit book');
  await screenshot('04-edited-book');

  await page.getByRole('navigation', { name: 'Основная навигация' }).getByRole('link', { name: 'Каталог' }).click();
  await page.getByLabel('Поиск по названию или автору').fill(title);
  await page.getByText(/Найдено записей: 1/).waitFor();
  steps.push('server-side catalog search');
  await screenshot('05-catalog-search');

  await page.getByRole('link', { name: 'Профиль' }).click();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await page.getByLabel('Электронная почта').fill(memberEmail);
  await page.getByLabel('Пароль').fill(memberPassword);
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.waitForURL('**/books');
  await page.goto(`${base}${bookPath}`);
  await page.getByRole('link', { name: 'Выдать книгу' }).click();
  const due = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel('Срок возврата').fill(due);
  await page.getByRole('button', { name: 'Выдать книгу' }).click();
  await page.waitForURL(/\/loans\/\d+$/);
  await page.locator('section[data-state="success"]').waitFor();
  assert.match(await page.locator('section[data-state="success"]').innerText(), /На руках/);
  steps.push('member issue loan');
  await screenshot('06-issued-loan');
  await page.getByRole('button', { name: 'Вернуть книгу' }).click();
  await page.getByText(/Возвращена \d{4}-\d{2}-\d{2}/).waitFor();
  steps.push('member return loan');
  await screenshot('07-returned-loan');

  await page.getByRole('link', { name: 'Профиль' }).click();
  await page.getByRole('button', { name: 'Выйти' }).click();
  steps.push('logout');
  await screenshot('08-logged-out');

  await page.goto(`${base}/books/BN-999999999`);
  await page.getByRole('alert').waitFor();
  steps.push('missing-book error state');
  await screenshot('09-not-found');
  await page.goto(`${base}/books?q=unlikely-${randomBytes(4).toString('hex')}`);
  await page.getByText(/Книги не найдены/).waitFor();
  steps.push('empty catalog state');
  await screenshot('10-empty-catalog');

  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `horizontal overflow at ${width}px`);
  }
  steps.push('375/768/1440 responsive overflow');
  assert.deepEqual(failures, []);
  assert.deepEqual(responseErrors, []);
} catch (error) {
  await screenshot('failure-current-state');
  throw error;
} finally {
  await context.close();
  if (video) {
    await video.saveAs(join(root, 'browser-flow.webm'));
    await unlink(await video.path());
  }
  await browser.close();
  await writeFile(join(root, 'browser-results.json'), JSON.stringify({ steps, failures, responseErrors, completed: steps.length === 10 }, null, 2));
}
