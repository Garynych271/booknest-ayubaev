import { authRequest, saveTokens } from './client';
import type { CurrentUser } from '../types';

interface ServerUser { id: number; email: string; role: 'member' | 'librarian'; is_active: boolean }
interface TokenPair { access_token: string; refresh_token: string; token_type: 'bearer' }

function toUser(value: ServerUser): CurrentUser {
  return { ...value, displayName: value.email.split('@')[0] };
}

export async function getMe(): Promise<CurrentUser> {
  return toUser(await authRequest('/api/v1/auth/me') as ServerUser);
}

export async function signIn(email: string, password: string): Promise<CurrentUser> {
  const form = new URLSearchParams({ username: email, password });
  const tokens = await authRequest('/api/v1/auth/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form,
  }, false) as TokenPair;
  saveTokens(tokens);
  try { return await getMe(); }
  catch (error) { saveTokens(null); throw error; }
}

export async function register(email: string, password: string): Promise<CurrentUser> {
  await authRequest('/api/v1/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }, false);
  return signIn(email, password);
}
