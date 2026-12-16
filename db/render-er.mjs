import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';

const source = new URL('./er-diagram.svg', import.meta.url);
const target = fileURLToPath(new URL('./er-diagram.png', import.meta.url));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
  await page.goto(source.href);
  await page.locator('svg').screenshot({ path: target });
  console.log(target);
} finally {
  await browser.close();
}
