import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const base = 'http://127.0.0.1:5186';
const out = 'docs/homework/week8';
const server = spawn('cmd.exe', ['/d', '/s', '/c', 'npm run dev -- --host 127.0.0.1 --port 5186 --strictPort'], {
  cwd: 'booknest-web', windowsHide: true, stdio: 'ignore',
});
const report = { measuredAt: new Date().toISOString(), browser: '', scenarios: [], pageErrors: [], consoleErrors: [],
  fixture: 'Two wishlist records seeded in localStorage; no claim of live API for these screenshots.' };
let browser;
try {
  await mkdir(`${out}/screenshots`, { recursive: true });
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(base)).ok) break; } catch { /* Starting. */ }
    await delay(250);
  }
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  report.browser = browser.version();
  const context = await browser.newContext({ viewport: { width: 375, height: 900 }, colorScheme: 'light' });
  const page = await context.newPage();
  page.on('pageerror', error => report.pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
  await page.goto(`${base}/login`);
  await page.evaluate(() => localStorage.setItem('booknest.catalog.v2', JSON.stringify({ version: 2, filters: {}, page: 1,
    wishlist: [{ id: 'OL109524W', title: 'Solaris', author: 'Stanislaw Lem' }, { id: 'OL999W', title: 'Dune', author: 'Frank Herbert' }] })));
  await page.reload();

  await page.goto(`${base}/wishlist?q=Solaris`);
  await page.waitForSelector('[data-wishlist-list] li');
  assert.equal(await page.locator('#wishlist-search').inputValue(), 'Solaris');
  assert.equal(await page.locator('[data-wishlist-list] li').count(), 1);
  assert.match(await page.locator('[data-wishlist-list]').textContent(), /Solaris/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.screenshot({ path: `${out}/screenshots/my-books-light-375.png`, fullPage: true });
  const tab = await context.newPage();
  await tab.goto(page.url());
  assert.equal(await tab.locator('#wishlist-search').inputValue(), 'Solaris');
  assert.equal(await tab.locator('[data-wishlist-list] li').count(), 1);
  await tab.close();
  report.scenarios.push({ name: 'URL-filtered My Books opens in a new tab', passed: true, fixture: true, overflow: 0 });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.setItem('booknest.theme', 'dark'));
  await page.reload();
  assert.equal(await page.locator('.page').getAttribute('data-theme'), 'dark');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.screenshot({ path: `${out}/screenshots/my-books-dark-1440.png`, fullPage: true });
  report.scenarios.push({ name: 'dark 1440 My Books', passed: true, fixture: true, overflow: 0 });

  await page.goto(`${base}/books/new`);
  assert.equal(await page.locator('main h1').textContent(), 'Новая запись BookNest');
  const fields = { '#record-title': 'Week 8 book', '#record-author': 'Test Author', '#record-isbn': '9780306406157',
    '#record-year': '2020', '#record-description': 'Created by the W8 browser audit.', '#record-issued': '2026-12-16', '#record-due': '2026-12-30' };
  for (const [selector, value] of Object.entries(fields)) await page.locator(selector).fill(value);
  await page.screenshot({ path: `${out}/screenshots/book-create-1440.png`, fullPage: true });
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/books\/BN-/);
  const created = new URL(page.url()).pathname;
  await page.goto(`${base}${created}/edit`);
  await page.waitForSelector('#record-title');
  assert.equal(await page.locator('#record-title').inputValue(), 'Week 8 book');
  assert.equal(await page.locator('main h1').textContent(), 'Редактирование записи');
  await page.screenshot({ path: `${out}/screenshots/book-edit-prefilled-1440.png`, fullPage: true });
  await page.locator('#record-title').fill('Week 8 edited book');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(`${base}${created}`);
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Week 8 edited book');
  assert.equal(await page.locator('main h1').textContent(), 'Week 8 edited book');
  report.scenarios.push({ name: 'one BookForm create/edit with prefill and stable ID', passed: true, created, mock: true });

  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto(`${base}/missing-week8-homework`);
  assert.equal(await page.locator('main h1').textContent(), 'Страница не найдена');
  assert.equal(await page.locator('main a[href="/books"]').count(), 1);
  await page.screenshot({ path: `${out}/screenshots/not-found-375.png`, fullPage: true });
  report.scenarios.push({ name: '404 with meaningful catalog navigation', passed: true });
  await context.close();
} finally {
  await writeFile(`${out}/browser-results.json`, JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  server.kill();
}
console.log(JSON.stringify({ browser: report.browser, scenarios: report.scenarios.length,
  pageErrors: report.pageErrors.length, consoleErrors: report.consoleErrors.length }));
if (report.pageErrors.length || report.consoleErrors.length) process.exitCode = 1;
