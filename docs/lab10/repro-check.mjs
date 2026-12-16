import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../.audit-tools/node_modules/playwright');
const root = dirname(fileURLToPath(import.meta.url));
const base = process.env.LAB10_WEB_URL;
if (!base) throw new Error('Set LAB10_WEB_URL to the clean-copy Vite origin');
const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  const response = await page.goto(`${base}/books`);
  assert.equal(response?.status(), 200);
  await page.getByText(/Найдено записей: 30/).waitFor();
  assert.deepEqual(errors, []);
  await page.screenshot({ path: join(root, 'screenshots', '18-clean-launch.png'), fullPage: true });
  await writeFile(join(root, 'repro-results.json'), JSON.stringify({
    cleanDirectory: true, viteStatus: response.status(), catalogTotal: 30, pageErrors: errors,
  }, null, 2));
} finally { await browser.close(); }
