import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { deleteServerBook } from '../../api/catalog';
import { useBook } from './useBooks';
import type { BookDetail, RequestState, SavedBook } from '../../types';
import { Badge } from '../../shared/components/Badge';
import { BookCover } from '../../shared/components/BookCover';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { ErrorBox } from '../../shared/components/ErrorBox';
import { Spinner } from '../../shared/components/Spinner';
import { editBookPath } from '../../shared/lib/navigation';
import { useAuth } from '../../shared/contexts/auth';
export interface BookDetailsProps { id: string | null; wishlist: SavedBook[]; storageAvailable: boolean; onToggle: (book: BookDetail) => void }
export function BookDetails({ id, wishlist, storageAvailable, onToggle }: BookDetailsProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const request = useBook(id);
  const result: RequestState<BookDetail> = id === null ? { status: 'empty', message: 'Выберите книгу в каталоге.' }
    : request.isLoading ? { status: 'loading' }
    : request.error ? { status: 'error', message: request.error }
    : request.data ? { status: 'success', data: request.data }
    : { status: 'loading' };
  const book = result.status === 'success' ? result.data : null;
  const saved = book ? wishlist.some(item => item.id === book.id) : false;
  return <main className="main main--book" aria-busy={result.status === 'loading'}>
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol><li><Link to="/books">Каталог</Link></li><li><span aria-current="page">{book?.title ?? 'Карточка книги'}</span></li></ol></nav>
    <h1>{book?.title ?? 'Карточка книги'}</h1>
    {result.status === 'loading' && <Spinner label="Загружаем книгу…" />}
    {result.status === 'empty' && <EmptyState><Link to="/books">{result.message}</Link></EmptyState>}
    {result.status === 'error' && <ErrorBox message={result.message} onRetry={request.retry} />}
    {book && <article className="book-detail" data-state="success">
      <BookCover key={book.cover ?? 'none'} book={book} detail />
      <section className="book-detail__specs"><h2>Характеристики</h2><dl>
        <dt>Автор</dt><dd>{book.author}</dd><dt>Год первой публикации</dt><dd>{book.year ?? 'Не указан'}</dd>
        <dt>Жанр</dt><dd>{book.genre}</dd>
        <dt>Экземпляры</dt><dd><Badge variant={book.available ? 'ok' : 'warn'}>{book.available ? 'Есть свободные' : 'Нет свободных'}</Badge></dd>
      </dl>
      <Button aria-pressed={saved} onClick={() => onToggle(book)}>{saved ? 'В моём списке' : 'Хочу прочитать'}</Button>
      {user && book.available && <p><Link to={`/loan?book=${encodeURIComponent(book.id)}`}>Выдать книгу</Link></p>}
      {user?.role === 'librarian' && <p><Link to={editBookPath(book.id)}>Редактировать запись</Link></p>}
      {user?.role === 'librarian' && <p><Button disabled={deleting} onClick={() => {
        if (!window.confirm(`Удалить книгу «${book.title}»?`)) return;
        setDeleting(true); setDeleteError('');
        void deleteServerBook(book.id).then(() => navigate('/books')).catch(error => {
          setDeleteError(error instanceof Error ? error.message : 'Не удалось удалить книгу.');
        }).finally(() => setDeleting(false));
      }}>{deleting ? 'Удаляем…' : 'Удалить книгу'}</Button></p>}
      {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      {!storageAvailable && <p className="storage-notice" role="status">Сохранение недоступно. Изменения действуют до закрытия страницы.</p>}</section>
      <section className="book-detail__description"><h2>Описание</h2><p>{book.description}</p></section>
    </article>}
  </main>;
}
