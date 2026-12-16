import { useParams } from 'react-router-dom';
import { ServerBookForm } from '../features/book-form/ServerBookForm';

export interface BookFormPageProps { mode: 'create' | 'edit' }

export function BookFormPage({ mode }: BookFormPageProps) {
  const { bookId } = useParams();
  return <ServerBookForm mode={mode} id={bookId ?? null} />;
}
