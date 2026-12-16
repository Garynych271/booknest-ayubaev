import { Link } from 'react-router-dom';
import { AuthForm } from '../features/auth/AuthForm';

export function RegisterPage() {
  return <main className="main auth-page"><h1>Регистрация в BookNest</h1>
    <AuthForm mode="register" />
    <p><Link to="/login">Уже есть аккаунт? Войти</Link></p>
  </main>;
}
