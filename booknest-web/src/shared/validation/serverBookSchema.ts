import { z } from 'zod';

export const serverBookSchema = z.object({
  title: z.string().trim().min(2, 'Введите название.').max(200),
  author: z.string().trim().min(2, 'Введите имя автора.').max(120),
  genre: z.enum(['scifi', 'history', 'poetry', 'cs']),
  year: z.coerce.number<number>().int().min(1450).max(2100),
  isbn: z.string().regex(/^\d{13}$/, 'ISBN должен состоять из 13 цифр.'),
  summary: z.string().trim().max(1000),
  total_copies: z.coerce.number<number>().int().min(1).max(100),
});

export type ServerBookValues = z.infer<typeof serverBookSchema>;
