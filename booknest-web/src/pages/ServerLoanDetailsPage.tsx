import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getServerLoan, returnServerLoan } from '../api/serverLoans';
import type { ServerLoan } from '../api/serverLoans';
import { Button } from '../shared/components/Button';
import { EmptyState } from '../shared/components/EmptyState';
import { ErrorBox } from '../shared/components/ErrorBox';
import { Spinner } from '../shared/components/Spinner';
import { useFetch } from '../shared/hooks/useFetch';

export function ServerLoanDetailsPage() {
  const { loanId } = useParams();
  const load = useCallback((signal: AbortSignal) => getServerLoan(loanId ?? '', signal), [loanId]);
  const request = useFetch(`loan:${loanId ?? ''}`, load, !!loanId);
  const [updated, setUpdated] = useState<ServerLoan | null>(null);
  const [returnError, setReturnError] = useState('');
  const [pending, setPending] = useState(false);
  const loan = updated?.id === request.data?.id ? updated : request.data;
  const returnBook = async () => {
    if (!loan || pending) return;
    setPending(true); setReturnError('');
    try { setUpdated(await returnServerLoan(loan.id)); }
    catch (error) { setReturnError(error instanceof Error ? error.message : 'Не удалось вернуть книгу.'); }
    finally { setPending(false); }
  };
  return <main className="main" aria-busy={request.isLoading}>
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol><li><Link to="/books">Каталог</Link></li><li><Link to="/loan">Выдача книги</Link></li><li><span aria-current="page">Данные выдачи</span></li></ol></nav>
    <h1>Данные выдачи</h1>
    {!loanId && <EmptyState>Выдача не выбрана.</EmptyState>}
    {request.isLoading && <Spinner label="Загружаем выдачу…" />}
    {request.error && <ErrorBox message={request.error} onRetry={request.retry} />}
    {loan && <section aria-label="Данные выдачи" data-state="success"><dl>
      <dt>Номер</dt><dd><code>{loan.id}</code></dd>
      <dt>Книга</dt><dd><Link to={`/books/BN-${loan.book_id}`}>Открыть книгу №{loan.book_id}</Link></dd>
      <dt>Дата выдачи</dt><dd><time dateTime={loan.issued_at}>{loan.issued_at.slice(0, 10)}</time></dd>
      <dt>Срок возврата</dt><dd><time dateTime={loan.due_at}>{loan.due_at.slice(0, 10)}</time></dd>
      <dt>Статус</dt><dd>{loan.returned_at ? `Возвращена ${loan.returned_at.slice(0, 10)}` : 'На руках'}</dd>
    </dl>{!loan.returned_at && <Button disabled={pending} onClick={() => { void returnBook(); }}>{pending ? 'Возвращаем…' : 'Вернуть книгу'}</Button>}
      {returnError && <p role="alert" className="form-error">{returnError}</p>}
    </section>}
    <p><Link to="/books">Вернуться в каталог</Link></p>
  </main>;
}
