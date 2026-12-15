import { Link } from 'react-router-dom';
import { LoanForm } from '../features/loans/LoanForm';

export function LoanPage() {
  return <main className="main">
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol>
      <li><Link to="/books">Каталог</Link></li>
      <li><span aria-current="page">Выдача книги</span></li>
    </ol></nav>
    <h1>Выдача книги</h1>
    <p className="form-note">Учебная форма сохраняет выдачу локально. Ответы 422 и 409 воспроизводит mock API; реального сервера пока нет.</p>
    <LoanForm />
  </main>;
}
