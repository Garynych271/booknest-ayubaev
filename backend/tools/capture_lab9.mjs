import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../.audit-tools/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = path.join(root, 'docs', 'lab9', 'screenshots');
const api = 'http://127.0.0.1:8012';
const web = process.env.BOOKNEST_WEB_URL ?? 'http://127.0.0.1:5173';
const suffix = randomBytes(4).toString('hex');
const password = `Pw9${randomBytes(16).toString('hex')}`;
const email = (name) => `lab9-${name}-${suffix}@booknest.dev`;
mkdirSync(output, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const request = context.request;
const results = { browser: 'Edge headless via Playwright', api, screenshots: [], network: [] };
const errors = [];
const screenshot = async (locator, name) => {
  await locator.screenshot({ path: path.join(output, name) });
  results.screenshots.push(name);
};

async function register(name) {
  const response = await request.post(`${api}/api/v1/auth/register`, {
    data: { email: email(name), password },
  });
  if (response.status() !== 201) throw new Error(`Register ${name}: ${response.status()}`);
}

async function access(name) {
  const response = await request.post(`${api}/api/v1/auth/token`, {
    form: { username: email(name), password },
  });
  if (response.status() !== 200) throw new Error(`Login ${name}: ${response.status()}`);
  return (await response.json()).access_token;
}

async function swaggerPage() {
  const page = await context.newPage();
  for (const [asset, contentType] of [['swagger-ui-bundle.js', 'application/javascript'],
    ['swagger-ui.css', 'text/css']]) {
    const cached = path.join(process.env.TEMP ?? '', `booknest-${asset}`);
    if (existsSync(cached)) {
      await page.route(`https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/${asset}`,
        (route) => route.fulfill({ body: readFileSync(cached), contentType }));
    }
  }
  await page.goto(`${api}/docs`, { waitUntil: 'domcontentloaded' });
  await page.locator('.swagger-ui .opblock').first().waitFor({ timeout: 20000 });
  return page;
}

async function authorize(page, name, screenshotName) {
  await page.getByRole('button', { name: 'Authorize', exact: true }).click();
  const form = page.locator('.auth-container');
  await form.locator('input[type=text]').first().fill(email(name));
  await form.locator('input[type=password]').first().fill(password);
  await form.locator('button').filter({ hasText: 'Authorize' }).first().click();
  await form.getByText('Authorized', { exact: true }).waitFor({ timeout: 15000 });
  if (screenshotName) {
    await page.addStyleTag({ content: '.auth-container input { visibility: hidden !important; }' });
    await screenshot(form, screenshotName);
  }
  await form.locator('button').filter({ hasText: 'Close' }).first().click();
}

async function execute(page, method, route, expected, file, body, loanId) {
  const block = page.locator('.opblock').filter({
    has: page.locator('.opblock-summary-path', { hasText: route }),
  }).filter({ has: page.locator('.opblock-summary-method', { hasText: method }) }).first();
  await block.locator('.opblock-summary').click();
  await block.getByRole('button', { name: 'Try it out' }).click();
  if (body) await block.locator('textarea').first().fill(JSON.stringify(body, null, 2));
  if (loanId) await block.locator('input[type=text]').first().fill(String(loanId));
  const responsePromise = page.waitForResponse((response) =>
    response.url().includes(route.replace('{loan_id}', String(loanId ?? ''))) &&
    response.request().method() === method, { timeout: 20000 });
  await block.getByRole('button', { name: 'Execute' }).click();
  const response = await responsePromise;
  if (response.status() !== expected) throw new Error(`${route}: expected ${expected}, got ${response.status()}`);
  const status = block.locator('.live-responses-table tbody .response-col_status').first();
  await status.waitFor();
  if (!(await status.innerText()).trim().startsWith(String(expected))) {
    throw new Error(`Swagger ${route}: wrong displayed status`);
  }
  await screenshot(block.locator('.live-responses-table'), file);
  results.network.push({ method, route, status: response.status() });
}

try {
  await register('a'); await register('b'); await register('lib');
  const elevated = spawnSync('C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe',
    ['-X', '-w', '-h', '127.0.0.1', '-p', '55432', '-U', 'booknest_admin',
      '-d', 'booknest_lab9', '-Atc', `UPDATE users SET role='librarian' WHERE email='${email('lib')}'`],
    { encoding: 'utf8' });
  if (elevated.status !== 0 || !elevated.stdout.includes('UPDATE 1')) {
    throw new Error('Trusted local librarian provisioning failed');
  }
  const libToken = await access('lib');
  const author = await request.post(`${api}/api/v1/authors`, {
    data: { name: `Swagger author ${suffix}` },
    headers: { Authorization: `Bearer ${libToken}` },
  });
  if (author.status() !== 201) throw new Error(`Setup author: ${author.status()}`);
  const book = await request.post(`${api}/api/v1/books`, {
    data: { title: `Swagger book ${suffix}`, author_id: (await author.json()).id,
      genre: 'cs', year: 2026, isbn: `978${parseInt(suffix, 16).toString().padStart(10, '0')}`,
      total_copies: 1 },
    headers: { Authorization: `Bearer ${libToken}` },
  });
  if (book.status() !== 201) throw new Error(`Setup book: ${book.status()}`);
  const tokenA = await access('a');
  const loan = await request.post(`${api}/api/v1/loans`, {
    data: { book_id: (await book.json()).id,
      due_at: new Date(Date.now() + 14 * 86400000).toISOString() },
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  if (loan.status() !== 201) throw new Error(`Setup loan: ${loan.status()}`);
  const loanId = (await loan.json()).id;

  const react = await context.newPage();
  react.on('pageerror', (error) => errors.push(error.message));
  await react.goto(`${web}/register`);
  await react.getByLabel('Электронная почта').fill(email('react'));
  await react.getByLabel('Пароль').fill(password);
  await screenshot(react.locator('main'), 'registration-form.png');
  await react.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await react.getByRole('link', { name: 'Профиль' }).click();
  await react.getByText(email('react')).waitFor();
  await screenshot(react, 'registration-success.png');
  await react.getByRole('button', { name: 'Выйти' }).click();
  await react.getByLabel('Электронная почта').fill(email('react'));
  await react.getByLabel('Пароль').fill(password);
  await screenshot(react.locator('main'), 'login-form.png');
  await react.getByRole('button', { name: 'Войти', exact: true }).click();
  await react.getByRole('link', { name: 'Мои книги' }).click();
  await react.getByRole('heading', { name: 'Мои книги' }).waitFor();
  await screenshot(react, 'protected-route.png');

  const guest = await swaggerPage();
  await execute(guest, 'GET', '/api/v1/auth/me', 401, 'swagger-401.png');
  const member = await swaggerPage();
  await authorize(member, 'a');
  await execute(member, 'POST', '/api/v1/authors', 403, 'swagger-403.png', { name: 'Denied' });
  const other = await swaggerPage();
  await authorize(other, 'b');
  await execute(other, 'GET', '/api/v1/loans/{loan_id}', 404,
    'swagger-foreign-loan-404.png', null, loanId);
  const librarian = await swaggerPage();
  await authorize(librarian, 'lib', 'swagger-authorized-redacted.png');
  await execute(librarian, 'POST', '/api/v1/authors', 201,
    'swagger-librarian-201.png', { name: `Created in Swagger ${suffix}` });

  await react.waitForTimeout(32000);
  const refresh = react.waitForResponse((response) => response.url().endsWith('/api/v1/auth/refresh'));
  await react.reload();
  const refreshResponse = await refresh;
  if (refreshResponse.status() !== 200) throw new Error(`Client refresh: ${refreshResponse.status()}`);
  await react.getByRole('heading', { name: 'Мои книги' }).waitFor();
  results.network.push({ method: 'POST', route: '/api/v1/auth/refresh',
    status: refreshResponse.status(), after: '30-second access expiry and page reload' });
  await screenshot(react, 'refresh-protected-route.png');
  await react.evaluate(() => sessionStorage.setItem('booknest.auth.tokens.v1', JSON.stringify({
    access_token: 'invalid', refresh_token: 'invalid', token_type: 'bearer',
  })));
  await react.reload();
  await react.waitForURL('**/login', { timeout: 15000 });
  await screenshot(react, 'failed-refresh-login.png');
  if (errors.length) throw new Error(`React page errors: ${errors.join('; ')}`);
  writeFileSync(path.join(root, 'docs', 'lab9', 'browser-results.json'),
    JSON.stringify(results, null, 2) + '\n');
  console.log(`Saved ${results.screenshots.length} genuine Edge screenshots; no token values logged.`);
} finally {
  await browser.close();
}
