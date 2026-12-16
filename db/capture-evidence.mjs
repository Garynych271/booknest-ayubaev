import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '../.audit-tools/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const screenshots = path.join(root, 'docs', 'lab8a', 'screenshots');
const psql = 'C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe';
const baseArgs = ['-X', '-w', '-h', '127.0.0.1', '-p', '55432',
  '-U', 'booknest_admin', '-d', 'booknest_lab8a', '-H'];

function run(args) {
  const result = spawnSync(psql, [...baseArgs, ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8' },
  });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}

function escaped(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 600 }, deviceScaleFactor: 1 });
  async function capture(title, subtitle, content, filename) {
    await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
      <style>
        body{margin:0;background:#f6f8fa;color:#17212b;font:16px Arial,sans-serif;letter-spacing:0}
        main{max-width:1320px;margin:auto;padding:30px 38px 40px}
        h1{font-size:28px;margin:0 0 8px;color:#17324d}p{margin:0 0 22px;color:#475569}
        table{border-collapse:collapse;width:100%;background:#fff;font:15px Consolas,monospace}
        th,td{border:1px solid #bcc8d4;padding:8px 10px;text-align:left}
        th{background:#dcebe8}section{margin:0 0 22px}h2{font-size:18px;margin:24px 0 8px}
        pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff;border:1px solid #bcc8d4;padding:18px;font:15px Consolas,monospace;line-height:1.5}
        .source{font:13px Consolas,monospace;color:#64748b;border-top:1px solid #bcc8d4;padding-top:12px}
      </style><main><h1>${title}</h1><p>${subtitle}</p>${content}
      <div class="source">Source: PostgreSQL 17.2 / psql / 127.0.0.1:55432 / booknest_lab8a. Captured with Edge; not a pgAdmin screenshot.</div></main></html>`);
    await page.screenshot({ path: path.join(screenshots, filename), fullPage: true });
  }

  const summary = run(['-c', `SELECT current_database() AS database, current_setting('server_version') AS version,
    (SELECT count(*) FROM authors) AS authors, (SELECT count(*) FROM books) AS books,
    (SELECT count(*) FROM genres) AS genres, (SELECT count(*) FROM users) AS users,
    (SELECT count(*) FROM loans) AS loans,
    (SELECT count(*) FROM loans WHERE returned_at IS NOT NULL) AS returned,
    (SELECT count(*) FROM loans WHERE returned_at IS NULL AND due_at < now()) AS overdue`]);
  const constraints = run(['-c', `SELECT contype AS type, count(*) AS count FROM pg_constraint c
    JOIN pg_class t ON t.oid=c.conrelid WHERE t.relnamespace='public'::regnamespace
    GROUP BY contype ORDER BY contype`]);
  await capture('BookNest schema check', 'Live psql queries: seven tables, seed sizes and constraints.',
    `<section>${summary}</section><h2>Constraints</h2><section>${constraints}</section>`, 'schema-check.png');

  const catalog = run(['-c', `SELECT b.id,b.title,a.name AS author,g.code AS primary_genre,
    b.available_copies,b.available_copies>0 AS available FROM books b
    JOIN authors a ON a.id=b.author_id JOIN genres g ON g.id=b.primary_genre_id
    ORDER BY b.id LIMIT 12`]);
  await capture('BookNest catalog query', 'Live PostgreSQL JOIN of books, authors and primary genres.',
    `<section>${catalog}</section>`, 'catalog-query.png');

  const rollback = run(['-f', 'db/transaction-demo.sql']);
  await capture('Two-step transaction and ROLLBACK',
    'Live psql execution: inventory 3 → 2 → 3; loans for book 30: 0 → 1 → 0.',
    `<section>${rollback}</section>`, 'rollback.png');

  const errors = readFileSync(path.join(root, 'docs/lab8a/constraint-errors.txt'), 'utf8');
  await capture('Rejected inserts', 'Unmodified PostgreSQL stderr from three invalid INSERT statements.',
    `<pre>${escaped(errors)}</pre>`, 'constraint-errors.png');

  const plan = readFileSync(path.join(root, 'docs/lab8a/benchmark-results.txt'), 'utf8');
  const lines = plan.split(/\r?\n/).filter((line) =>
    /Main-screen query|Parallel Seq Scan on books b|Bitmap (Heap|Index) Scan on books b|Bitmap Index Scan on benchmark_title_prefix_idx|Execution Time:|500000 \| 500000/.test(line)).map((line) => line.trim());
  await capture('500,000-row index comparison',
    'Extracted lines from real EXPLAIN (ANALYZE, BUFFERS); full plans saved separately.',
    `<pre>${escaped(lines.join('\n'))}</pre>`, 'index-comparison.png');
  console.log('Saved 5 Edge screenshots of actual PostgreSQL results.');
} finally {
  await browser.close();
}
