-- Run once before and once after indexes.sql; compare the real plans.
\echo Catalog title-prefix lookup
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, title
FROM books
WHERE lower(title) LIKE 'booknest study book 2%'
ORDER BY title, id
LIMIT 5;

\echo Open overdue loans ordered by due date
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, book_id, due_at
FROM loans
WHERE returned_at IS NULL AND due_at < now()
ORDER BY due_at
LIMIT 5;
