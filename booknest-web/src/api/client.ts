import type { ErrorKind } from '../types';
export const BASE_URL = 'https://openlibrary.org';
export interface RequestOptions { signal?: AbortSignal; timeout?: number }
export class ApiError extends Error {
  readonly status: number;
  readonly kind: ErrorKind;
  constructor(message: string, status = 0, kind: ErrorKind = 'http') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
  }
}
export async function request(path: string, params: Record<string, string> = {}, { signal, timeout = 20000 }: RequestOptions = {}): Promise<unknown> {
  const url = new URL(path, BASE_URL);
  if (url.origin !== BASE_URL) throw new ApiError('Invalid API origin', 0, 'data');
  url.search = new URLSearchParams(params).toString();
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  let expired = false;
  const timer = setTimeout(() => { expired = true; controller.abort(); }, timeout);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new ApiError(`HTTP ${response.status}`, response.status);
    return await response.json() as unknown;
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Canceled', 'AbortError');
    if (expired) throw new ApiError('Request timed out', 0, 'timeout');
    if (error instanceof ApiError || isAbort(error)) throw error;
    throw new ApiError(error instanceof Error ? error.message : 'Request failed', 0, error instanceof SyntaxError ? 'data' : 'network');
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
export function isAbort(error: unknown): boolean { return error instanceof Error && error.name === 'AbortError'; }
export function errorMessage(error: unknown, online = true): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'Книга или адрес API не найдены (HTTP 404).';
    if (error.status >= 500) return `Сервис временно недоступен (HTTP ${error.status}). Попробуйте позже.`;
    if (error.status >= 400) return `API отклонил запрос (HTTP ${error.status}). Проверьте запрос и повторите.`;
    if (error.kind === 'timeout') return 'Сервис не ответил за 20 секунд. Повторите запрос.';
    if (error.kind === 'data') return 'API вернул некорректные данные. Повторите запрос позже.';
  }
  return online ? 'Не удалось связаться с Open Library. Проверьте соединение и повторите.' : 'Нет подключения к сети. Подключитесь и повторите запрос.';
}

const AUTH_TOKENS_KEY = 'booknest.auth.tokens.v1';
const API_URL = import.meta.env.VITE_BOOKNEST_API_URL ?? 'http://127.0.0.1:8000';
interface AuthTokens { access_token: string; refresh_token: string; token_type: 'bearer' }
let volatileTokens: AuthTokens | null = null;

export class AuthApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message); this.name = 'AuthApiError'; this.status = status;
  }
}

export function readTokens(): AuthTokens | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(AUTH_TOKENS_KEY) ?? 'null');
    if (value && typeof value === 'object' && 'access_token' in value && 'refresh_token' in value
        && typeof value.access_token === 'string' && typeof value.refresh_token === 'string') {
      return { access_token: value.access_token, refresh_token: value.refresh_token, token_type: 'bearer' };
    }
  } catch { return volatileTokens; }
  return volatileTokens;
}

export function saveTokens(tokens: AuthTokens | null): void {
  volatileTokens = tokens;
  try {
    if (tokens) sessionStorage.setItem(AUTH_TOKENS_KEY, JSON.stringify(tokens));
    else sessionStorage.removeItem(AUTH_TOKENS_KEY);
  } catch { /* In-memory login remains until reload. */ }
}

let refreshInFlight: Promise<string> | null = null;

async function responseJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new AuthApiError(response.status, response.status === 401
    ? 'Неверные учётные данные или срок действия токена истёк.'
    : `Сервер вернул HTTP ${response.status}.`);
  return response.json() as Promise<unknown>;
}

async function refreshAccess(): Promise<string> {
  const tokens = readTokens();
  if (!tokens) throw new AuthApiError(401, 'Войдите в аккаунт.');
  const response = await fetch(new URL('/api/v1/auth/refresh', API_URL), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: tokens.refresh_token }),
  });
  const value = await responseJson(response) as { access_token?: string };
  if (typeof value.access_token !== 'string') throw new AuthApiError(500, 'Некорректный ответ сервера.');
  saveTokens({ ...tokens, access_token: value.access_token });
  return value.access_token;
}

export async function authRequest(path: string, init: RequestInit = {}, secured = true): Promise<unknown> {
  const url = new URL(path, API_URL);
  if (url.origin !== new URL(API_URL).origin || !url.pathname.startsWith('/api/v1/')) {
    throw new AuthApiError(0, 'Invalid API origin');
  }
  const send = (token: string | null) => fetch(url, {
    ...init, headers: { Accept: 'application/json', ...init.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  let response = await send(secured ? readTokens()?.access_token ?? null : null);
  if (secured && response.status === 401 && readTokens()?.refresh_token) {
    try {
      refreshInFlight ??= refreshAccess().finally(() => { refreshInFlight = null; });
      response = await send(await refreshInFlight);
    } catch { /* Fall through to the common unauthorized path. */ }
  }
  if (secured && response.status === 401) {
    saveTokens(null);
    window.dispatchEvent(new Event('booknest:unauthorized'));
  }
  return responseJson(response);
}
