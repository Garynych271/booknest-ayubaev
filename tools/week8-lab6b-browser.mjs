import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const base = 'http://127.0.0.1:5185';
const out = 'docs/lab6b';
const server = spawn('cmd.exe', ['/d', '/s', '/c', 'npm run dev -- --host 127.0.0.1 --port 5185 --strictPort'], {
  cwd: 'booknest-web', windowsHide: true, stdio: 'ignore',
});
const report = { measuredAt: new Date().toISOString(), browser: '', checks: [], pageErrors: [] };
let browser;
try {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(base)).ok) break; } catch { /* Starting. */ }
    await delay(250);
  }
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  report.browser = browser.version();
  for (const { theme, width } of [{ theme: 'light', width: 375 }, { theme: 'dark', width: 1440 }]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(error.message));
    await page.goto(`${base}/books/new`);
    await page.evaluate(value => localStorage.setItem('booknest.theme', value), theme);
    await page.reload();
    await page.locator('#record-title').fill('Новая книга');
    await page.locator('a.form-cancel').click();
    await page.waitForSelector('dialog[open]');
    const measured = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
      theme: document.querySelector('.page')?.getAttribute('data-theme') }));
    assert.equal(measured.width, measured.scrollWidth);
    assert.equal(measured.theme, theme);
    await page.screenshot({ path: `${out}/screenshots/week8-book-guard-${theme}-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Продолжить редактирование' }).click();
    assert.equal(new URL(page.url()).pathname, '/books/new');
    await page.locator('a.form-cancel').click();
    await page.getByRole('button', { name: 'Уйти без сохранения' }).click();
    await page.waitForURL('**/books');
    report.checks.push({ theme, width, passed: true, measured, stayAndLeave: true });
    await context.close();
  }
} finally {
  await writeFile(`${out}/week8-browser-results.json`, JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  server.kill();
}
console.log(JSON.stringify({ browser: report.browser, checks: report.checks.length, pageErrors: report.pageErrors.length }));
if (report.pageErrors.length) process.exitCode = 1;
