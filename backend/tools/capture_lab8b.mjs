import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '../../.audit-tools/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = path.join(root, 'docs', 'lab8b', 'screenshots');
const base = 'http://127.0.0.1:8011';
mkdirSync(output, { recursive: true });

function escaped(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function psql(query) {
  const result = spawnSync('C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe',
    ['-X', '-w', '-h', '127.0.0.1', '-p', '55432', '-U', 'booknest_admin',
      '-d', 'booknest_lab8b', '-H', '-c', query],
    { encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8' } });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  async function capture(title, subtitle, body, file) {
    await page.setContent(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>${title}</title>
      <style>body{margin:0;background:#f6f8fa;color:#17212b;font:16px Arial,sans-serif}
      main{max-width:1320px;margin:auto;padding:24px 32px}h1{font-size:27px;margin:0 0 8px}
      p{color:#475569}table{border-collapse:collapse;background:white;width:100%}
      td,th{border:1px solid #bcc8d4;padding:7px 9px;text-align:left;font:15px Consolas,monospace}
      pre{white-space:pre-wrap;overflow-wrap:anywhere;background:white;border:1px solid #bcc8d4;
      padding:18px;font:15px Consolas,monospace;line-height:1.5}</style>
      <main><h1>${title}</h1><p>${subtitle}</p>${body}</main></html>`);
    await page.screenshot({ path: path.join(output, file), fullPage: true });
  }

  const structure = psql(`SELECT table_name, count(*) AS columns FROM information_schema.columns
    WHERE table_schema='public' AND table_name <> 'alembic_version'
    GROUP BY table_name ORDER BY table_name`);
  const revisions = psql('SELECT version_num AS applied_revision FROM alembic_version');
  await capture('BookNest PostgreSQL structure',
    'Live psql query on booknest_lab8b, PostgreSQL 17.2. Not a pgAdmin screenshot.',
    structure + revisions, 'database-structure.png');

  const migrationLog = readFileSync(path.join(root, 'docs/lab8b/migration-cycle.txt'), 'utf8');
  const migrationLines = migrationLog.split(/\r?\n/).filter((line) =>
    line.startsWith('STEP:') || line.includes('Running downgrade') ||
    line.includes('Running upgrade') || line.includes('No new upgrade operations') ||
    line.trim() === '001_lab8a_schema' || line.trim().startsWith('002_book_summary_indexes'));
  await capture('Alembic migration cycle',
    'Selected unmodified lines from the saved real CLI log; full log is included separately.',
    `<pre>${escaped(migrationLines.join('\n'))}</pre>`, 'migration-cycle.png');

  const sqlLog = readFileSync(path.join(root, 'docs/lab8b/sql-log.txt'), 'utf8');
  for (const [label, file] of [['LAZY', 'nplusone-before.png'],
    ['SELECTINLOAD', 'nplusone-after.png']]) {
    const lines = sqlLog.split(/\r?\n/).filter((line) =>
      line.startsWith(`${label} BOOKS=`) || line.startsWith(`${label} SELECT `));
    await capture(`${label} relationship loading`,
      'Selected lines from actual SQLAlchemy echo/event log; full SQL saved in sql-log.txt.',
      `<pre>${escaped(lines.join('\n'))}</pre>`, file);
  }

  if (!process.argv.includes('--logs-only')) {
  for (const [asset, mime] of [['swagger-ui-bundle.js', 'application/javascript'],
    ['swagger-ui.css', 'text/css']]) {
    await page.route(`https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/${asset}`,
      (route) => route.fulfill({
        body: readFileSync(path.join(process.env.TEMP, `booknest-${asset}`)),
        contentType: mime,
      }));
  }
  await page.goto(`${base}/docs`, { waitUntil: 'domcontentloaded' });
  await page.locator('.swagger-ui .opblock').first().waitFor({ timeout: 20000 });
  const isbn = `${Date.now()}`.slice(-13).padStart(13, '0');
  const created = await page.request.post(`${base}/api/v1/books`, { data: {
    title: `Swagger Loan ${Date.now()}`, author_id: 1, genre: 'scifi', year: 2020,
    isbn, total_copies: 1,
  } });
  if (created.status() !== 201) throw new Error(`Book setup: ${created.status()}`);
  const book = await created.json();
  const block = page.locator('.opblock').filter({
    has: page.locator('.opblock-summary-path', { hasText: '/api/v1/loans' }),
  }).filter({ has: page.locator('.opblock-summary-method', { hasText: 'POST' }) }).first();
  await block.locator('.opblock-summary').click();
  await block.getByRole('button', { name: 'Try it out' }).click();
  await block.locator('textarea').first().fill(JSON.stringify({
    book_id: book.id, user_id: 1,
    due_at: new Date(Date.now() + 14 * 86400000).toISOString(),
  }, null, 2));
  for (const [expected, file] of [[201, 'loan-success-201.png'], [409, 'loan-conflict-409.png']]) {
    const responsePromise = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/loans') && response.request().method() === 'POST');
    await block.getByRole('button', { name: 'Execute' }).click();
    const response = await responsePromise;
    if (response.status() !== expected) throw new Error(`Loan response: ${response.status()}`);
    const status = block.locator('.live-responses-table tbody .response-col_status').first();
    await status.waitFor({ timeout: 10000 });
    await page.waitForTimeout(400);
    if ((await status.innerText()).trim() !== String(expected)) {
      throw new Error(`Swagger displayed ${(await status.innerText()).trim()}, expected ${expected}`);
    }
    await block.screenshot({ path: path.join(output, file) });
    console.log(file, response.status());
  }
  console.log('Saved 6 Edge screenshots: psql, Alembic, SQL logs and real Swagger responses.');
  }
} finally {
  await browser.close();
}
