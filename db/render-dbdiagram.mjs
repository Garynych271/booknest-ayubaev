import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const source = fileURLToPath(new URL('./er-diagram.dbml', import.meta.url));
const target = fileURLToPath(new URL('./er-diagram-dbdiagram.png', import.meta.url));
const dbml = readFileSync(source, 'utf8');
const encoded = encodeURIComponent(Buffer.from(dbml, 'utf8').toString('base64'));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1050 }, deviceScaleFactor: 1 });
  await page.goto(`https://dbdiagram.io/embed#c=${encoded}`, {
    waitUntil: 'domcontentloaded', timeout: 30000,
  });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: target, clip: { x: 0, y: 250, width: 1600, height: 490 } });
  console.log(`${page.url().split('#')[0]} -> ${target}`);
} finally {
  await browser.close();
}
