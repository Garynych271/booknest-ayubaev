import { useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthApiError } from '../../api/client';
import { Button } from '../../shared/components/Button';
import { useAuth } from '../../shared/contexts/auth';

export interface AuthFormProps { mode: 'login' | 'register' }

export function AuthForm({ mode }: AuthFormProps) {
  const { signIn, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;
  const destination = from?.startsWith('/') && !from.startsWith('//') ? from : '/books';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    setPending(true);
    setError('');
    try {
      if (mode === 'login') await signIn(email, password);
      else await register(email, password);
      navigate(destination, { replace: true });
    } catch (reason) {
      setError(reason instanceof AuthApiError
        ? reason.status === 409 ? 'Этот e-mail уже зарегистрирован.' : reason.message
        : 'Не удалось связаться с сервером. Повторите попытку.');
    } finally { setPending(false); }
  };

  return <form className="book-record-form" onSubmit={event => { void submit(event); }}>
    <p><label htmlFor="auth-email">Электронная почта</label>
      <input id="auth-email" name="email" type="email" autoComplete="email" required /></p>
    <p><label htmlFor="auth-password">Пароль</label>
      <input id="auth-password" name="password" type="password"
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        minLength={mode === 'register' ? 8 : undefined} required /></p>
    {mode === 'register' && <p>Пароль: не менее 8 символов, буквы и цифры.</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <Button type="submit" disabled={pending}>{pending ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}</Button>
  </form>;
}
