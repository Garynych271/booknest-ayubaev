import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const base = 'http://127.0.0.1:5187';
const server = spawn('cmd.exe', ['/d', '/s', '/c', 'npm run dev -- --host 127.0.0.1 --port 5187 --strictPort'], {
  cwd: 'booknest-web', windowsHide: true, stdio: 'ignore',
});
const result = { measuredAt: new Date().toISOString(), browser: '', passed: false, focusOrder: [], error: null,
  aria: null, pageErrors: [], consoleErrors: [] };
let browser;
try {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(base)).ok) break; } catch { /* Starting. */ }
    await delay(250);
  }
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  result.browser = browser.version();
  const page = await browser.newPage({ viewport: { width: 375, height: 900 } });
  page.on('pageerror', error => result.pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') result.consoleErrors.push(message.text()); });
  await page.goto(`${base}/loan`);
  await page.locator('#loan-reader').focus();
  result.focusOrder.push(await page.evaluate(() => document.activeElement?.id));
  await page.keyboard.press('Tab');
  result.focusOrder.push(await page.evaluate(() => document.activeElement?.id));
  assert.deepEqual(result.focusOrder, ['loan-reader', 'loan-email']);
  await page.keyboard.type('invalid-email');
  await page.keyboard.press('Tab');
  result.focusOrder.push(await page.evaluate(() => document.activeElement?.id));
  assert.equal(result.focusOrder[2], 'loan-book');
  await page.waitForSelector('#loan-email-error[role="alert"]');
  result.error = await page.locator('#loan-email-error').textContent();
  result.aria = await page.locator('#loan-email').evaluate(element => ({
    invalid: element.getAttribute('aria-invalid'), describedBy: element.getAttribute('aria-describedby'),
  }));
  assert.equal(result.aria.invalid, 'true');
  assert.equal(result.aria.describedBy, 'loan-email-error');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.screenshot({ path: 'docs/practices/evidence/week8/screenshots/loan-keyboard-error.png', fullPage: true });
  result.passed = true;
  await page.close();
} finally {
  await writeFile('docs/practices/evidence/week8/accessibility-results.json', JSON.stringify(result, null, 2));
  if (browser) await browser.close();
  server.kill();
}
console.log(JSON.stringify({ passed: result.passed, focusOrder: result.focusOrder, pageErrors: result.pageErrors.length,
  consoleErrors: result.consoleErrors.length }));
if (result.pageErrors.length || result.consoleErrors.length) process.exitCode = 1;
