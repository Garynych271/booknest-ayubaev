// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthApiError, authRequest } from '../src/api/client';
import { searchCatalog } from '../src/api/catalog';

const loans = vi.hoisted(() => ({ availableBooks: vi.fn(), issueLoan: vi.fn() }));
vi.mock('../src/api/serverLoans', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/api/serverLoans')>();
  return { ...actual, availableBooks: loans.availableBooks, issueLoan: loans.issueLoan };
});
import { ServerLoanForm } from '../src/features/loans/ServerLoanForm';

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('uses the relative own API and maps server books', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    items: [{ id: 42, title: 'Solaris', author_id: 3, author: { id: 3, name: 'Lem' },
      genre: 'scifi', year: 1961, isbn: '9780571311571', summary: null,
      total_copies: 2, available_copies: 1 }], total: 1, page: 1, size: 20,
  }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const result = await searchCatalog({ query: 'Solaris', genre: 'science-fiction', sort: 'title', available: true }, 1);
  expect(result.books[0]).toMatchObject({ id: 'BN-42', author: 'Lem', available: true });
  const url = fetchMock.mock.calls[0][0] as URL;
  expect(url.pathname).toBe('/api/v1/books');
  expect(url.searchParams.get('genre')).toBe('scifi');
});

it('exposes the correlated server error without an internal traceback', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    code: 'conflict', message: 'ISBN уже существует', details: [{ loc: ['body', 'isbn'], msg: 'Дубликат' }], request_id: 'server-id',
  }), { status: 409, headers: { 'X-Request-ID': 'server-id' } })));
  await expect(authRequest('/api/v1/books', { method: 'POST' })).rejects.toMatchObject({
    status: 409, code: 'conflict', requestId: 'server-id', message: 'ISBN уже существует',
  } satisfies Partial<AuthApiError>);
});

it('shows validation errors without sending an invalid loan', async () => {
  loans.availableBooks.mockResolvedValue([{ id: 42, title: 'Solaris', author: { id: 3, name: 'Lem' } }]);
  const router = createMemoryRouter([{ path: '/loan', element: <ServerLoanForm /> }], { initialEntries: ['/loan'] });
  render(<RouterProvider router={router} />);
  const submit = await screen.findByRole('button', { name: 'Выдать книгу' });
  fireEvent.click(submit);
  await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2));
  expect(loans.issueLoan).not.toHaveBeenCalled();
});
