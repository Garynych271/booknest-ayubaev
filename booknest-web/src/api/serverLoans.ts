import { authRequest } from './client';
import type { ServerBook } from './catalog';

export interface ServerLoan {
  id: number; book_id: number; user_id: number; issued_at: string; due_at: string;
  returned_at: string | null;
}
interface Page<T> { items: T[]; total: number }

export async function availableBooks(signal?: AbortSignal): Promise<ServerBook[]> {
  const response = await authRequest('/api/v1/books?available_only=true&size=100', { signal }, false) as Page<ServerBook>;
  return response.items;
}

export async function issueLoan(bookId: number, dueDate: string): Promise<ServerLoan> {
  return authRequest('/api/v1/loans', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ book_id: bookId, due_at: new Date(`${dueDate}T12:00:00`).toISOString() }) }) as Promise<ServerLoan>;
}

export async function getServerLoan(id: string, signal?: AbortSignal): Promise<ServerLoan> {
  return authRequest(`/api/v1/loans/${encodeURIComponent(id)}`, { signal }) as Promise<ServerLoan>;
}

export async function returnServerLoan(id: number): Promise<ServerLoan> {
  return authRequest(`/api/v1/loans/${id}/return`, { method: 'POST' }) as Promise<ServerLoan>;
}
