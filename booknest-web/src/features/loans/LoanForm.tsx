import { useEffect, useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { SubmitHandler } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { createLoan, MockLoanApiError } from '../../api/loans';
import { isAbort } from '../../api/client';
import { Button } from '../../shared/components/Button';
import { FieldErrorText } from '../book-form/FieldErrorText';
import { useUnsavedChangesGuard } from '../../shared/hooks/useUnsavedChangesGuard';
import { loanBooks, loanSchema } from '../../shared/validation/loanSchema';
import type { LoanFormValues } from '../../shared/validation/loanSchema';

export function LoanForm() {
  const navigate = useNavigate();
  const submitting = useRef<AbortController | null>(null);
  const { register, handleSubmit, setError, clearErrors, formState: { errors, isSubmitting, isDirty } } = useForm<LoanFormValues>({
    resolver: zodResolver(loanSchema), mode: 'onBlur',
    defaultValues: { readerName: '', email: '', issuedAt: '', dueDate: '', note: '' },
  });
  const guard = useUnsavedChangesGuard(isDirty);
  useEffect(() => () => submitting.current?.abort(), []);

  const submit: SubmitHandler<LoanFormValues> = async values => {
    clearErrors();
    const controller = new AbortController();
    submitting.current?.abort();
    submitting.current = controller;
    try {
      const record = await createLoan(values, { signal: controller.signal });
      guard.allowNavigation();
      navigate(`/loans/${encodeURIComponent(record.id)}`, { replace: true });
    } catch (error) {
      if (isAbort(error)) return;
      if (error instanceof MockLoanApiError && error.status === 422) {
        for (const issue of error.detail) {
          setError(issue.loc[1], { type: 'server', message: issue.msg });
        }
        return;
      }
      if (error instanceof MockLoanApiError && error.status === 409) {
        setError('bookId', { type: 'server', message: 'Эта книга уже выдана (учебный ответ 409).' });
        return;
      }
      setError('root.server', { type: 'server', message: 'Учебный сервис не сохранил выдачу. Повторите позже.' });
    } finally {
      if (submitting.current === controller) submitting.current = null;
    }
  };

  return <>
    <form className="book-record-form" noValidate onSubmit={event => { void handleSubmit(submit)(event); }}>
      <fieldset><legend>Читатель</legend>
        <p><label htmlFor="loan-reader">Имя и фамилия</label><input id="loan-reader" autoComplete="name" {...register('readerName')} aria-invalid={Boolean(errors.readerName)} aria-describedby={errors.readerName ? 'loan-reader-error' : undefined} /><FieldErrorText id="loan-reader-error" message={errors.readerName?.message} /></p>
        <p><label htmlFor="loan-email">Электронная почта</label><input id="loan-email" type="email" autoComplete="email" {...register('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'loan-email-error' : undefined} /><FieldErrorText id="loan-email-error" message={errors.email?.message} /></p>
      </fieldset>
      <fieldset><legend>Выдача</legend>
        <p><label htmlFor="loan-book">Книга</label><select id="loan-book" {...register('bookId', { valueAsNumber: true })} aria-invalid={Boolean(errors.bookId)} aria-describedby={errors.bookId ? 'loan-book-error' : undefined}><option value="">Выберите книгу</option>{loanBooks.map(book => <option key={book.id} value={book.id}>{book.title}</option>)}</select><FieldErrorText id="loan-book-error" message={errors.bookId?.message} /></p>
        <p><label htmlFor="loan-issued">Дата выдачи</label><input id="loan-issued" type="date" {...register('issuedAt')} aria-invalid={Boolean(errors.issuedAt)} aria-describedby={errors.issuedAt ? 'loan-issued-error' : undefined} /><FieldErrorText id="loan-issued-error" message={errors.issuedAt?.message} /></p>
        <p><label htmlFor="loan-due">Дата возврата</label><input id="loan-due" type="date" {...register('dueDate')} aria-invalid={Boolean(errors.dueDate)} aria-describedby={errors.dueDate ? 'loan-due-error' : undefined} /><FieldErrorText id="loan-due-error" message={errors.dueDate?.message} /></p>
        <p><label htmlFor="loan-note">Комментарий</label><textarea id="loan-note" rows={4} {...register('note')} aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? 'loan-note-error' : undefined} /><FieldErrorText id="loan-note-error" message={errors.note?.message} /></p>
      </fieldset>
      {errors.root?.server?.message && <p className="form-error" role="alert">{errors.root.server.message}</p>}
      <div className="form-actions">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Сохраняем…' : 'Выдать книгу'}</Button>
        <Link className="book-card__button form-cancel" to="/books">Вернуться в каталог</Link>
      </div>
    </form>
    {guard.prompt}
  </>;
}
