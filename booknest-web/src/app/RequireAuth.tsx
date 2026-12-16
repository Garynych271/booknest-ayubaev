import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../shared/contexts/auth';

export interface RequireAuthProps { children: ReactNode; role?: 'member' | 'librarian' }

export function RequireAuth({ children, role }: RequireAuthProps) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <main className="main" role="status">Проверка входа...</main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) return <main className="main"><h1>Нет доступа</h1><p>Недостаточно прав для этой страницы.</p></main>;
  return children;
}
