import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getLoan, MockLoanApiError } from '../api/loans';
import type { LoanRecord } from '../api/loans';
import { isAbort } from '../api/client';
import { ErrorBox } from '../shared/components/ErrorBox';
import { Spinner } from '../shared/components/Spinner';
import { loanBookTitle } from '../shared/validation/loanSchema';

export function LoanDetailsPage() {
  const { loanId } = useParams();
  const [record, setRecord] = useState<LoanRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getLoan(loanId ?? '', { signal: controller.signal }).then(value => {
      setRecord(value);
      setLoading(false);
    }).catch(reason => {
      if (isAbort(reason)) return;
      setError(reason instanceof MockLoanApiError && reason.status === 404 ? 'Выдача не найдена в локальных данных.' : 'Не удалось загрузить выдачу.');
      setLoading(false);
    });
    return () => controller.abort();
  }, [loanId, attempt]);
  return <main className="main">
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol><li><Link to="/books">Каталог</Link></li><li><Link to="/loan">Выдача книги</Link></li><li><span aria-current="page">Созданная выдача</span></li></ol></nav>
    <h1>Созданная выдача</h1>
    {loading && <Spinner label="Загружаем выдачу…" />}
    {error && <ErrorBox message={error} onRetry={() => { setError(null); setLoading(true); setAttempt(value => value + 1); }} />}
    {record && <section aria-label="Данные выдачи"><dl>
      <dt>Номер</dt><dd><code>{record.id}</code></dd>
      <dt>Книга</dt><dd>{loanBookTitle(record.values.bookId)}</dd>
      <dt>Читатель</dt><dd>{record.values.readerName}</dd>
      <dt>Электронная почта</dt><dd>{record.values.email}</dd>
      <dt>Дата выдачи</dt><dd><time dateTime={record.values.issuedAt}>{record.values.issuedAt}</time></dd>
      <dt>Дата возврата</dt><dd><time dateTime={record.values.dueDate}>{record.values.dueDate}</time></dd>
    </dl></section>}
    <p><Link to="/books">Вернуться в каталог</Link></p>
  </main>;
}
