import { authRequest } from './client';
import { genres } from '../shared/lib/preferences';
import type { Book, BookDetail, Filters, Genre, SearchResult } from '../types';

export const PAGE_SIZE = 20;
export const MIN_QUERY = 2;
export type ServerGenre = 'scifi' | 'history' | 'poetry' | 'cs';
export interface ServerBook {
  id: number; title: string; author_id: number; author: { id: number; name: string };
  genre: ServerGenre; year: number; isbn: string; summary: string | null;
  total_copies: number; available_copies: number;
}
interface Page<T> { items: T[]; total: number; page: number; size: number }
interface ServerAuthor { id: number; name: string }

const serverGenres: Partial<Record<Genre, ServerGenre>> = {
  'science-fiction': 'scifi', history: 'history', programming: 'cs', poetry: 'poetry',
};

export function serverBookId(id: string): number {
  if (!/^BN-[1-9]\d*$/.test(id)) throw new Error('Некорректный идентификатор книги.');
  return Number(id.slice(3));
}

export function toBook(item: ServerBook): Book {
  const labels: Record<ServerGenre, string> = {
    scifi: genres['science-fiction'], history: genres.history, poetry: genres.poetry, cs: genres.programming,
  };
  return { id: `BN-${item.id}`, title: item.title, author: item.author.name,
    year: item.year, genre: labels[item.genre], available: item.available_copies > 0,
    rating: null, cover: null };
}

export async function searchCatalog(filters: Filters, page: number, signal?: AbortSignal): Promise<SearchResult> {
  const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE),
    sort: filters.sort === 'year-desc' ? '-year' : 'title' });
  if (filters.query.trim()) params.set('q', filters.query.trim());
  const genre = serverGenres[filters.genre];
  if (genre) params.set('genre', genre);
  if (filters.available) params.set('available_only', 'true');
  const result = await authRequest(`/api/v1/books?${params}`, { signal }, false) as Page<ServerBook>;
  return { books: result.items.map(toBook), total: result.total, skipped: 0 };
}

export async function getCatalogBook(id: string, signal?: AbortSignal): Promise<BookDetail> {
  const item = await getServerBook(id, signal);
  return { ...toBook(item), description: item.summary || 'Описание пока не добавлено.' };
}

export async function getServerBook(id: string, signal?: AbortSignal): Promise<ServerBook> {
  return authRequest(`/api/v1/books/${serverBookId(id)}`, { signal }, false) as Promise<ServerBook>;
}

export async function findOrCreateAuthor(name: string, signal?: AbortSignal): Promise<number> {
  const result = await authRequest(`/api/v1/authors?${new URLSearchParams({ q: name, size: '100' })}`,
    { signal }, false) as Page<ServerAuthor>;
  const existing = result.items.find(item => item.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (existing) return existing.id;
  const created = await authRequest('/api/v1/authors', { method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }) as ServerAuthor;
  return created.id;
}

export async function saveServerBook(mode: 'create' | 'edit', id: string | null,
  data: Omit<ServerBook, 'id' | 'author' | 'available_copies'>, signal?: AbortSignal): Promise<ServerBook> {
  const path = mode === 'create' ? '/api/v1/books' : `/api/v1/books/${serverBookId(id ?? '')}`;
  return authRequest(path, { method: mode === 'create' ? 'POST' : 'PATCH', signal,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }) as Promise<ServerBook>;
}

export async function deleteServerBook(id: string): Promise<void> {
  await authRequest(`/api/v1/books/${serverBookId(id)}`, { method: 'DELETE' });
}
