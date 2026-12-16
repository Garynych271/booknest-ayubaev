import { useCallback } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { serverBookId } from '../../api/catalog';
import { AuthApiError, isAbort } from '../../api/client';
import { availableBooks, issueLoan } from '../../api/serverLoans';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { ErrorBox } from '../../shared/components/ErrorBox';
import { Spinner } from '../../shared/components/Spinner';
import { useFetch } from '../../shared/hooks/useFetch';
import { useUnsavedChangesGuard } from '../../shared/hooks/useUnsavedChangesGuard';
import { FieldErrorText } from '../book-form/FieldErrorText';

const schema = z.object({ bookId: z.number().int().positive('Выберите книгу.'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату возврата.')
    .refine(value => value > new Date().toISOString().slice(0, 10), 'Дата возврата должна быть позже сегодня.') });
type Values = z.infer<typeof schema>;

export function ServerLoanForm() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const selected = params.get('book');
  const load = useCallback((signal: AbortSignal) => availableBooks(signal), []);
  const books = useFetch('available-books', load);
  const { register, handleSubmit, setError, clearErrors, formState: { errors, isSubmitting, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema), mode: 'onBlur', defaultValues: {
      bookId: selected ? safeBookId(selected) : 0, dueDate: '',
    },
  });
  const guard = useUnsavedChangesGuard(isDirty);
  const submit = async (values: Values) => {
    clearErrors();
    try {
      const loan = await issueLoan(values.bookId, values.dueDate);
      guard.allowNavigation();
      navigate(`/loans/${loan.id}`, { replace: true });
    } catch (error) {
      if (isAbort(error)) return;
      if (error instanceof AuthApiError && error.status === 409) {
        setError('bookId', { type: 'server', message: error.message }); return;
      }
      setError('root.server', { type: 'server', message: error instanceof Error ? error.message : 'Не удалось выдать книгу.' });
    }
  };
  if (books.isLoading) return <Spinner label="Загружаем доступные книги…" />;
  if (books.error) return <ErrorBox message={books.error} onRetry={books.retry} />;
  if (books.data?.length === 0) return <EmptyState>Свободных книг нет. Вернитесь в каталог позже.</EmptyState>;
  return <><form className="book-record-form" noValidate onSubmit={event => { void handleSubmit(submit)(event); }}>
    <fieldset><legend>Выдача книги</legend>
      <p><label htmlFor="loan-book">Книга</label><select id="loan-book" {...register('bookId', { valueAsNumber: true })}
        aria-invalid={!!errors.bookId} aria-describedby={errors.bookId ? 'loan-book-error' : undefined}>
        <option value="0">Выберите книгу</option>{books.data?.map(book => <option key={book.id} value={book.id}>{book.title} — {book.author.name}</option>)}
      </select><FieldErrorText id="loan-book-error" message={errors.bookId?.message} /></p>
      <p><label htmlFor="loan-due">Срок возврата</label><input id="loan-due" type="date" {...register('dueDate')}
        aria-invalid={!!errors.dueDate} aria-describedby={errors.dueDate ? 'loan-due-error' : undefined} /><FieldErrorText id="loan-due-error" message={errors.dueDate?.message} /></p>
    </fieldset>
    {errors.root?.server?.message && <p className="form-error" role="alert">{errors.root.server.message}</p>}
    <div className="form-actions"><Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Выдаём…' : 'Выдать книгу'}</Button><Link to="/books" className="book-card__button form-cancel">Отмена</Link></div>
  </form>{guard.prompt}</>;
}

function safeBookId(id: string): number {
  try { return serverBookId(id); } catch { return 0; }
}
