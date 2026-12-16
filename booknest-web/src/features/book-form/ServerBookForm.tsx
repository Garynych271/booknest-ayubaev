import { useCallback, useEffect, useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { findOrCreateAuthor, getServerBook, saveServerBook } from '../../api/catalog';
import type { ServerBook } from '../../api/catalog';
import { AuthApiError, isAbort } from '../../api/client';
import { Button } from '../../shared/components/Button';
import { ErrorBox } from '../../shared/components/ErrorBox';
import { Spinner } from '../../shared/components/Spinner';
import { useFetch } from '../../shared/hooks/useFetch';
import { useUnsavedChangesGuard } from '../../shared/hooks/useUnsavedChangesGuard';
import { bookPath } from '../../shared/lib/navigation';
import { serverBookSchema } from '../../shared/validation/serverBookSchema';
import type { ServerBookValues } from '../../shared/validation/serverBookSchema';
import { FieldErrorText } from './FieldErrorText';

export interface ServerBookFormProps { mode: 'create' | 'edit'; id: string | null }
const defaults: ServerBookValues = { title: '', author: '', genre: 'scifi', year: new Date().getFullYear(),
  isbn: '', summary: '', total_copies: 1 };
const labels = { scifi: 'Научная фантастика', history: 'История', poetry: 'Поэзия', cs: 'Программирование' };

export function ServerBookForm({ mode, id }: ServerBookFormProps) {
  const navigate = useNavigate();
  const load = useCallback((signal: AbortSignal) => getServerBook(id ?? '', signal), [id]);
  const source = useFetch(`server-book:${id ?? ''}`, load, mode === 'edit' && id !== null);
  const submitting = useRef<AbortController | null>(null);
  const { register, handleSubmit, reset, setError, clearErrors, formState: { errors, isSubmitting, isDirty } } = useForm<ServerBookValues>({
    resolver: zodResolver(serverBookSchema), mode: 'onBlur', defaultValues: defaults,
  });
  const guard = useUnsavedChangesGuard(isDirty);
  useEffect(() => { if (source.data) reset(toValues(source.data)); }, [reset, source.data]);
  useEffect(() => () => submitting.current?.abort(), []);

  const submit = async (values: ServerBookValues) => {
    clearErrors();
    const controller = new AbortController();
    submitting.current?.abort();
    submitting.current = controller;
    try {
      const authorId = source.data?.author.name.toLocaleLowerCase() === values.author.toLocaleLowerCase()
        ? source.data.author_id : await findOrCreateAuthor(values.author, controller.signal);
      const saved = await saveServerBook(mode, id, {
        title: values.title, author_id: authorId, genre: values.genre, year: values.year,
        isbn: values.isbn, summary: values.summary || null, total_copies: values.total_copies,
      }, controller.signal);
      guard.allowNavigation();
      navigate(bookPath(`BN-${saved.id}`), { replace: true });
    } catch (error) {
      if (isAbort(error)) return;
      if (error instanceof AuthApiError) {
        for (const detail of error.details) {
          const field = detail.loc?.at(-1);
          if (typeof field === 'string' && field in defaults) {
            setError(field as keyof ServerBookValues, { type: 'server', message: detail.msg || error.message });
            return;
          }
        }
      }
      setError('root.server', { type: 'server', message: error instanceof Error ? error.message : 'Не удалось сохранить книгу.' });
    } finally { if (submitting.current === controller) submitting.current = null; }
  };

  if (mode === 'edit' && source.isLoading) return <main className="main"><h1>Редактирование книги</h1><Spinner label="Загружаем книгу…" /></main>;
  if (mode === 'edit' && source.error) return <main className="main"><h1>Редактирование книги</h1><ErrorBox message={source.error} onRetry={source.retry} /></main>;
  return <main className="main form-page">
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol><li><Link to="/books">Каталог</Link></li><li><span aria-current="page">{mode === 'create' ? 'Новая книга' : 'Редактирование'}</span></li></ol></nav>
    <h1>{mode === 'create' ? 'Новая книга BookNest' : 'Редактирование книги'}</h1>
    <form className="book-record-form" noValidate onSubmit={event => { void handleSubmit(submit)(event); }}>
      <fieldset><legend>Книга</legend>
        <p><label htmlFor="record-title">Название</label><input id="record-title" {...register('title')} aria-invalid={!!errors.title} aria-describedby={errors.title ? 'record-title-error' : undefined} /><FieldErrorText id="record-title-error" message={errors.title?.message} /></p>
        <p><label htmlFor="record-author">Автор</label><input id="record-author" {...register('author')} aria-invalid={!!errors.author} aria-describedby={errors.author ? 'record-author-error' : undefined} /><FieldErrorText id="record-author-error" message={errors.author?.message} /></p>
        <p><label htmlFor="record-genre">Жанр</label><select id="record-genre" {...register('genre')}>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></p>
        <p><label htmlFor="record-isbn">ISBN</label><input id="record-isbn" inputMode="numeric" {...register('isbn')} aria-invalid={!!errors.isbn} aria-describedby={errors.isbn ? 'record-isbn-error' : undefined} /><FieldErrorText id="record-isbn-error" message={errors.isbn?.message} /></p>
        <p><label htmlFor="record-year">Год публикации</label><input id="record-year" type="number" {...register('year', { valueAsNumber: true })} aria-invalid={!!errors.year} aria-describedby={errors.year ? 'record-year-error' : undefined} /><FieldErrorText id="record-year-error" message={errors.year?.message} /></p>
        <p><label htmlFor="record-copies">Экземпляров</label><input id="record-copies" type="number" min="1" max="100" {...register('total_copies', { valueAsNumber: true })} aria-invalid={!!errors.total_copies} aria-describedby={errors.total_copies ? 'record-copies-error' : undefined} /><FieldErrorText id="record-copies-error" message={errors.total_copies?.message} /></p>
        <p><label htmlFor="record-description">Описание</label><textarea id="record-description" rows={6} {...register('summary')} aria-invalid={!!errors.summary} aria-describedby={errors.summary ? 'record-description-error' : undefined} /><FieldErrorText id="record-description-error" message={errors.summary?.message} /></p>
      </fieldset>
      {errors.root?.server?.message && <p className="form-error" role="alert">{errors.root.server.message}</p>}
      <div className="form-actions"><Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Сохраняем…' : mode === 'create' ? 'Создать книгу' : 'Сохранить изменения'}</Button><Link className="book-card__button form-cancel" to={id ? bookPath(id) : '/books'}>Отмена</Link></div>
    </form>{guard.prompt}
  </main>;
}

function toValues(book: ServerBook): ServerBookValues {
  return { title: book.title, author: book.author.name, genre: book.genre, year: book.year,
    isbn: book.isbn, summary: book.summary ?? '', total_copies: book.total_copies };
}
