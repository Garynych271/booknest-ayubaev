// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { SavedBook } from '../src/types';
import { WishlistPage } from '../src/pages/WishlistPage';

afterEach(cleanup);

const books: SavedBook[] = [
  { id: 'OL109524W', title: 'Solaris', author: 'Stanislaw Lem' },
  { id: 'OL999W', title: 'Dune', author: 'Frank Herbert' },
];

function makeRouter(url: string) {
  return createMemoryRouter([{
    path: '/wishlist', element: <WishlistPage books={books} onRemove={() => {}} storageAvailable />,
  }], { initialEntries: [url] });
}

describe('My books URL filter', () => {
  it('restores a query from a direct link and updates the URL on change', async () => {
    const router = makeRouter('/wishlist?q=lem');
    render(<RouterProvider router={router} />);
    const input = await screen.findByRole('searchbox', { name: 'Поиск в моих книгах' });
    expect((input as HTMLInputElement).value).toBe('lem');
    expect(screen.getByRole('link', { name: /Solaris/ })).toBeDefined();
    expect(screen.queryByRole('link', { name: /Dune/ })).toBeNull();
    fireEvent.change(input, { target: { value: 'Dune' } });
    await waitFor(() => expect(router.state.location.search).toBe('?q=Dune'));
    expect(screen.getByRole('link', { name: /Dune/ })).toBeDefined();
    expect(screen.queryByRole('link', { name: /Solaris/ })).toBeNull();
  });

  it('uses a distinct empty state for a filter with no matches', async () => {
    render(<RouterProvider router={makeRouter('/wishlist?q=missing')} />);
    expect(await screen.findByText('По фильтру книги не найдены.')).toBeDefined();
  });
});
