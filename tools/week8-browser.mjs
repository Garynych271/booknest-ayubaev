import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const base = 'http://127.0.0.1:5184';
const out = 'docs/practices/evidence/week8';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const server = spawn('cmd.exe', ['/d', '/s', '/c', 'npm run dev -- --host 127.0.0.1 --port 5184 --strictPort'], {
  cwd: 'booknest-web', windowsHide: true, stdio: 'ignore',
});
const report = { measuredAt: new Date().toISOString(), browser: '', scenarios: [], pageErrors: [], consoleErrors: [] };
let browser;

async function waitServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try { if ((await fetch(base)).ok) return; } catch { /* Vite is starting. */ }
    await delay(250);
  }
  throw new Error('Vite did not start');
}

async function fillLoan(page, overrides = {}) {
  const values = {
    readerName: 'Алия Нурланова', email: 'aliya@example.test', bookId: '42',
    issuedAt: '2026-12-16', dueDate: '2026-12-30', note: 'Проверка недели 8', ...overrides,
  };
  await page.locator('#loan-reader').fill(values.readerName);
  await page.locator('#loan-email').fill(values.email);
  await page.locator('#loan-book').selectOption(values.bookId);
  await page.locator('#loan-issued').fill(values.issuedAt);
  await page.locator('#loan-due').fill(values.dueDate);
  await page.locator('#loan-note').fill(values.note);
}

try {
  await waitServer();
  await mkdir(`${out}/screenshots`, { recursive: true });
  browser = await chromium.launch({ executablePath: edge, headless: true });
  report.browser = browser.version();
  const context = await browser.newContext({ viewport: { width: 375, height: 900 }, colorScheme: 'light' });
  async function scenario(name, action) {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', error => report.pageErrors.push({ name, message: error.message }));
    page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push({ name, message: message.text() }); });
    try { report.scenarios.push({ name, passed: true, evidence: await action(page) }); }
    catch (error) { report.scenarios.push({ name, passed: false, error: error.stack }); }
    await page.close();
    console.log(name, report.scenarios.at(-1).passed);
  }

  await scenario('loan client validation and cross-field rule', async page => {
    await page.goto(`${base}/loan`);
    assert.equal(await page.locator('main h1').textContent(), 'Выдача книги');
    await page.locator('form button[type="submit"]').click();
    await page.waitForSelector('#loan-email[aria-invalid="true"]');
    assert.equal(await page.locator('#loan-email').getAttribute('aria-describedby'), 'loan-email-error');
    assert.ok(await page.locator('[role="alert"]').count() >= 4);
    await page.screenshot({ path: `${out}/screenshots/loan-client-errors.png`, fullPage: true });
    await fillLoan(page, { dueDate: '2026-12-16' });
    await page.locator('#loan-due').blur();
    await page.locator('form button[type="submit"]').click();
    await page.waitForSelector('#loan-due[aria-invalid="true"]');
    assert.match(await page.locator('#loan-due-error').textContent(), /позже/);
    await page.screenshot({ path: `${out}/screenshots/loan-cross-field.png`, fullPage: true });
    return { invalidBlocked: true, alertsLinked: true, crossField: true };
  });

  await scenario('mock 422, 409 and disabled submit', async page => {
    const results = [];
    for (const item of [
      { email: 'reject@booknest.test', bookId: '42', status: 422, target: '#loan-email' },
      { email: 'aliya@example.test', bookId: '43', status: 409, target: '#loan-book' },
    ]) {
      await page.goto(`${base}/loan`);
      await fillLoan(page, item);
      const submit = page.locator('form button[type="submit"]');
      await submit.click();
      assert.equal(await submit.isDisabled(), true);
      assert.equal(await submit.textContent(), 'Сохраняем…');
      await page.waitForSelector(`${item.target}[aria-invalid="true"]`);
      assert.equal(await page.locator(item.target).getAttribute('aria-describedby') !== null, true);
      await page.screenshot({ path: `${out}/screenshots/loan-mock-${item.status}.png`, fullPage: true });
      results.push({ status: item.status, field: item.target, submitDisabledDuringRequest: true });
    }
    return results;
  });

  await scenario('loan create, redirect, reload and 404', async page => {
    await page.goto(`${base}/loan`);
    await fillLoan(page);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL(/\/loans\/LN-/);
    const path = new URL(page.url()).pathname;
    await page.waitForSelector('section[aria-label="Данные выдачи"]');
    assert.match(await page.locator('main').textContent(), /Алия Нурланова/);
    await page.screenshot({ path: `${out}/screenshots/loan-created.png`, fullPage: true });
    await page.reload();
    await page.waitForSelector('section[aria-label="Данные выдачи"]');
    await page.goto(`${base}/loans/LN-NOT-FOUND`);
    await page.waitForSelector('[data-error-message]');
    assert.match(await page.locator('[data-error-message]').textContent(), /не найдена/);
    return { path, persistedOnReload: true, unknownLoan: 404 };
  });

  await scenario('unsaved changes dialog stays or leaves', async page => {
    await page.goto(`${base}/loan`);
    await page.locator('#loan-reader').fill('Алия');
    await page.locator('a.form-cancel').click();
    await page.waitForSelector('dialog[open]');
    await page.screenshot({ path: `${out}/screenshots/loan-unsaved-guard.png`, fullPage: true });
    await page.getByRole('button', { name: 'Продолжить редактирование' }).click();
    assert.equal(new URL(page.url()).pathname, '/loan');
    assert.equal(await page.locator('#loan-reader').inputValue(), 'Алия');
    await page.locator('a.form-cancel').click();
    await page.getByRole('button', { name: 'Уйти без сохранения' }).click();
    await page.waitForURL('**/books');
    return { stayPreservedInput: true, leaveNavigated: true };
  });

  await scenario('URL filters and 404', async page => {
    await page.goto(`${base}/books?q=Solaris&genre=science-fiction&page=2`);
    assert.equal(await page.locator('#search').inputValue(), 'Solaris');
    assert.equal(await page.locator('#genre').inputValue(), 'science-fiction');
    await page.goto(`${base}/missing-week8`);
    assert.equal(await page.locator('main h1').textContent(), 'Страница не найдена');
    await page.screenshot({ path: `${out}/screenshots/not-found.png`, fullPage: true });
    return { query: 'Solaris', genre: 'science-fiction', unknownRoute: 404 };
  });
  await scenario('direct Open Library detail URL', async page => {
    const responses = [];
    page.on('response', response => {
      if (response.url().includes('openlibrary.org/works/OL109524W.json')) responses.push({ url: response.url(), status: response.status() });
    });
    await page.goto(`${base}/books/OL109524W`);
    await page.waitForSelector('.book-detail[data-state="success"]');
    assert.equal(await page.locator('main h1').textContent(), 'Solaris');
    assert.ok(responses.some(response => response.status === 200));
    await page.screenshot({ path: `${out}/screenshots/direct-book-detail.png`, fullPage: true });
    return { id: 'OL109524W', title: 'Solaris', responses };
  });
  await context.close();
} finally {
  await writeFile(`${out}/browser-results.json`, JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  server.kill();
}

const failed = report.scenarios.filter(item => !item.passed);
console.log(JSON.stringify({ browser: report.browser, scenarios: report.scenarios.length, failed: failed.length,
  pageErrors: report.pageErrors.length, consoleErrors: report.consoleErrors.length }));
if (failed.length || report.pageErrors.length) process.exitCode = 1;
