import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../.audit-tools/node_modules/playwright');
const root = dirname(fileURLToPath(import.meta.url));
const base = process.env.LAB10_WEB_URL;
if (!base || !process.env.LAB10_LIBRARIAN_EMAIL || !process.env.LAB10_LIBRARIAN_PASSWORD || !process.env.LAB10_DUPLICATE_ISBN) {
  throw new Error('Set local audit URL, librarian credentials and duplicate ISBN');
}
const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const steps = [];
const capture = name => page.screenshot({ path: join(root, 'screenshots', `${name}.png`), fullPage: true });
try {
  let refreshCount = 0;
  page.on('response', response => { if (response.url().includes('/api/v1/auth/refresh')) refreshCount++; });
  await page.goto(`${base}/login`);
  await page.getByLabel('Электронная почта').fill(process.env.LAB10_LIBRARIAN_EMAIL);
  await page.getByLabel('Пароль').fill(process.env.LAB10_LIBRARIAN_PASSWORD);
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.waitForURL('**/books');
  await page.getByRole('heading', { name: 'Каталог книг BookNest' }).waitFor();
  await page.evaluate(() => {
    const key = 'booknest.auth.tokens.v1';
    const value = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.setItem(key, JSON.stringify({ ...value, access_token: 'expired-test-token' }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Новая запись' }).waitFor();
  assert.equal(refreshCount, 1);
  steps.push('single refresh and original request retry after controlled invalid access token');
  await capture('11-refreshed-session');

  await page.getByRole('link', { name: 'Новая запись' }).click();
  await page.getByLabel('Название').fill('Duplicate ISBN check');
  await page.getByLabel('Автор').fill('Lab Ten Author');
  await page.getByLabel('ISBN').fill(process.env.LAB10_DUPLICATE_ISBN);
  await page.getByLabel('Год публикации').fill('2024');
  await page.getByLabel('Экземпляров').fill('1');
  await page.getByRole('button', { name: 'Создать книгу' }).click();
  await page.getByText('ISBN уже существует').waitFor();
  assert.equal(await page.locator('#record-isbn').getAttribute('aria-invalid'), 'true');
  steps.push('server 409 mapped to accessible ISBN field');
  await capture('12-duplicate-isbn');

  const catalog = await context.newPage();
  await catalog.setViewportSize({ width: 375, height: 812 });
  await catalog.goto(`${base}/books`);
  await catalog.getByLabel('Тёмная тема').check();
  await catalog.getByRole('heading', { name: 'Каталог книг BookNest' }).waitFor();
  assert.equal(await catalog.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await catalog.screenshot({ path: join(root, 'screenshots', '13-dark-mobile.png'), fullPage: true });
  steps.push('375px dark theme without horizontal overflow');

  await catalog.route('**/api/v1/books?*', async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
  await catalog.goto(`${base}/books?q=Integration`);
  await catalog.getByText('Загружаем книги…').waitFor();
  await catalog.screenshot({ path: join(root, 'screenshots', '14-loading.png'), fullPage: true });
  await catalog.getByText(/Найдено записей:/).waitFor();
  await catalog.unroute('**/api/v1/books?*');
  steps.push('loading UI under controlled delayed response');

  await catalog.route('**/api/v1/books?*', route => route.abort('failed'));
  await catalog.goto(`${base}/books?q=Integration`);
  await catalog.getByRole('alert').waitFor();
  await catalog.screenshot({ path: join(root, 'screenshots', '15-network-error.png'), fullPage: true });
  await catalog.unroute('**/api/v1/books?*');
  await catalog.getByRole('button', { name: 'Повторить' }).click();
  await catalog.getByText(/Найдено записей:/).waitFor();
  steps.push('controlled network failure then Retry success');
  await catalog.close();
} finally {
  await context.close();
  await browser.close();
  await writeFile(join(root, 'state-results.json'), JSON.stringify({ steps, completed: steps.length === 5 }, null, 2));
}
