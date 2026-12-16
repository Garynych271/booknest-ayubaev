import { chromium } from '../../.audit-tools/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const base = 'http://127.0.0.1:8000';
const output = fileURLToPath(new URL('../../docs/lab7/screenshots/', import.meta.url));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${base}/docs`, { waitUntil: 'domcontentloaded' });
  await page.locator('.swagger-ui .opblock').first().waitFor({ timeout: 20000 });
  await page.screenshot({ path: path.join(output, 'swagger-overview.png'), fullPage: true });

  const operation = (method, path) => page.locator('.opblock').filter({
    has: page.locator('.opblock-summary-path', { hasText: path }),
  }).filter({
    has: page.locator('.opblock-summary-method', { hasText: method }),
  }).first();

  async function execute(block, filename, body, parameter) {
    if (!(await block.locator('.opblock-body').isVisible())) {
      await block.locator('.opblock-summary').click();
    }
    const tryIt = block.getByRole('button', { name: 'Try it out' });
    if (!(await block.getByRole('button', { name: 'Cancel' }).count())) {
      await tryIt.waitFor({ state: 'visible', timeout: 15000 });
      await tryIt.click();
    }
    if (body) await block.locator('textarea').first().fill(JSON.stringify(body, null, 2));
    if (parameter) await block.locator('.parameters input').first().fill(parameter);
    await block.getByRole('button', { name: 'Execute' }).click();
    const status = block.locator('.live-responses-table tbody .response-col_status').first();
    await status.waitFor({ timeout: 15000 });
    const actual = (await status.innerText()).trim();
    await block.screenshot({ path: path.join(output, `${filename}.png`) });
    console.log(filename, actual);
    return actual;
  }

  const author = operation('POST', '/api/v1/authors');
  if (await execute(author, 'author-created-201', { name: 'Stanislaw Lem' }) !== '201') {
    throw new Error('Author creation did not return 201');
  }
  const authors = await (await page.request.get(`${base}/api/v1/authors?sort=-id&size=1`)).json();
  const book = operation('POST', '/api/v1/books');
  const payload = { title: 'Solaris', author_id: authors.items[0].id, genre: 'scifi', year: 1961,
    isbn: '9780571311571', total_copies: 2 };
  if (await execute(book, 'book-created-201', payload) !== '201') {
    throw new Error('Book creation did not return 201');
  }
  if (await execute(book, 'duplicate-isbn-409', payload) !== '409') {
    throw new Error('Duplicate ISBN did not return 409');
  }
  if (await execute(book, 'validation-422', { ...payload, title: '   ', isbn: 'bad' }) !== '422') {
    throw new Error('Invalid body did not return 422');
  }
  const missing = operation('GET', '/api/v1/books/{book_id}');
  if (await execute(missing, 'missing-book-404', null, '999') !== '404') {
    throw new Error('Missing book did not return 404');
  }
} finally {
  await browser.close();
}
