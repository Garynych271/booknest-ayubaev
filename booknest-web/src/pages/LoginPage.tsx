import { Link } from 'react-router-dom';
import { Button } from '../shared/components/Button';
import { useAuth } from '../shared/contexts/auth';
import { AuthForm } from '../features/auth/AuthForm';

export function LoginPage() {
  const { user, signOut } = useAuth();
  return <main className="main auth-page">
    <h1>{user ? 'Профиль' : 'Вход в BookNest'}</h1>
    {user ? <><p>{user.email} · {user.role === 'librarian' ? 'Библиотекарь' : 'Читатель'}</p>
      <Button onClick={signOut}>Выйти</Button></>
      : <><AuthForm mode="login" /><p><Link to="/register">Создать аккаунт</Link></p></>}
  </main>;
}
