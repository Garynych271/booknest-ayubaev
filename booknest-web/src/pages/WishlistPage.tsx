import type { SavedBook } from '../types';
import { useSearchParams } from 'react-router-dom';
import { Wishlist } from '../features/wishlist/Wishlist';

export interface WishlistPageProps { books: SavedBook[]; onRemove: (id: string) => void; storageAvailable: boolean }

export function WishlistPage({ books, onRemove, storageAvailable }: WishlistPageProps) {
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') ?? '').slice(0, 80);
  const filtered = books.filter(book => `${book.title} ${book.author}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <main className="main">
    <h1>Мои книги</h1>
    <div className="wishlist-filter">
      <label htmlFor="wishlist-search">Поиск в моих книгах</label>
      <input id="wishlist-search" type="search" value={query} maxLength={80}
        onChange={event => setParams(event.target.value ? { q: event.target.value } : {})} />
    </div>
    <Wishlist books={filtered} onRemove={onRemove} emptyMessage={books.length ? 'По фильтру книги не найдены.' : 'В списке пока нет книг.'} />
    {!storageAvailable && <p className="storage-notice" role="status">Сохранение недоступно. Изменения действуют до закрытия страницы.</p>}
  </main>;
}
