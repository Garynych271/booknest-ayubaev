import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../.audit-tools/node_modules/playwright');
const root = dirname(fileURLToPath(import.meta.url));
const { LAB10_WEB_URL: web, LAB10_API_URL: api, LAB10_READY_FILE: ready } = process.env;
if (!web || !api || !ready) throw new Error('Set LAB10_WEB_URL, LAB10_API_URL, LAB10_READY_FILE');
const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
try {
  await page.goto(`${web}/books?q=Integration`);
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').innerText(), /недоступен|связаться/i);
  await page.screenshot({ path: join(root, 'screenshots', '16-backend-stopped.png'), fullPage: true });
  await writeFile(ready, 'backend-down-confirmed');
  let restored = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${api}/health`)).ok) { restored = true; break; } } catch { /* Still stopped. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.equal(restored, true, 'backend did not restart');
  await page.getByRole('button', { name: 'Повторить' }).click();
  await page.getByText(/Найдено записей:/).waitFor();
  await page.screenshot({ path: join(root, 'screenshots', '17-backend-restored.png'), fullPage: true });
  await writeFile(join(root, 'outage-results.json'), JSON.stringify({ stopped: true, retryAfterRestart: true }, null, 2));
} finally { await browser.close(); }
