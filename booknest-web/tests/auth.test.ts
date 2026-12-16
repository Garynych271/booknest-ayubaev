// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { authRequest, readTokens, saveTokens } from '../src/api/client';

beforeEach(() => { sessionStorage.clear(); saveTokens(null); vi.restoreAllMocks(); });

it('adds Bearer once and retries the original request after one refresh', async () => {
  saveTokens({ access_token: 'old', refresh_token: 'refresh', token_type: 'bearer' });
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response('{}', { status: 401 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'new' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1 }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await authRequest('/api/v1/auth/me')).toEqual({ id: 1 });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer old');
  expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/auth/refresh');
  expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer new');
  expect(readTokens()?.access_token).toBe('new');
  vi.unstubAllGlobals();
});

it('clears tokens after failed refresh', async () => {
  saveTokens({ access_token: 'old', refresh_token: 'bad', token_type: 'bearer' });
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', fetchMock);
  await expect(authRequest('/api/v1/auth/me')).rejects.toMatchObject({ status: 401 });
  expect(readTokens()).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  vi.unstubAllGlobals();
});
