import { Link } from 'react-router-dom';
import { ServerLoanForm } from '../features/loans/ServerLoanForm';

export function LoanPage() {
  return <main className="main">
    <nav className="breadcrumbs" aria-label="Хлебные крошки"><ol>
      <li><Link to="/books">Каталог</Link></li>
      <li><span aria-current="page">Выдача книги</span></li>
    </ol></nav>
    <h1>Выдача книги</h1>
    <p className="form-note">Книга будет выдана текущему пользователю. Возврат доступен на странице выдачи.</p>
    <ServerLoanForm />
  </main>;
}
