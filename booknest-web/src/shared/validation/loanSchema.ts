import { z } from 'zod';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export const loanSchema = z.object({
  readerName: z.string().trim().min(2, 'Введите имя не короче 2 символов.').max(80, 'Не более 80 символов.'),
  email: z.email('Проверьте формат e-mail.').max(120, 'Не более 120 символов.'),
  bookId: z.number({ error: 'Выберите книгу.' }).int().positive('Выберите книгу.'),
  issuedAt: z.string().regex(isoDate, 'Укажите дату выдачи.'),
  dueDate: z.string().regex(isoDate, 'Укажите дату возврата.'),
  note: z.string().max(300, 'Не более 300 символов.'),
}).refine(values => values.dueDate > values.issuedAt, {
  path: ['dueDate'],
  message: 'Дата возврата должна быть позже даты выдачи.',
});

export type LoanFormValues = z.infer<typeof loanSchema>;

export const loanBooks = [
  { id: 42, title: 'Solaris' },
  { id: 43, title: '1984' },
  { id: 44, title: 'Clean Code' },
] as const;

export function loanBookTitle(id: number): string {
  return loanBooks.find(book => book.id === id)?.title ?? `Книга №${id}`;
}
