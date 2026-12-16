\echo PostgreSQL version and database
SELECT current_database(), current_setting('server_version') AS server_version;

\echo Required table and constraint counts
SELECT count(*) AS tables
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';

SELECT c.contype, count(*) AS count
FROM pg_constraint c
JOIN pg_class t ON t.oid = c.conrelid
WHERE t.relnamespace = 'public'::regnamespace
GROUP BY c.contype ORDER BY c.contype;

\echo Seed counts and loan states
SELECT (SELECT count(*) FROM authors) AS authors,
       (SELECT count(*) FROM books) AS books,
       (SELECT count(*) FROM genres) AS genres,
       (SELECT count(*) FROM book_genres) AS book_genres,
       (SELECT count(*) FROM users) AS users,
       (SELECT count(*) FROM profiles) AS profiles,
       (SELECT count(*) FROM loans) AS loans,
       (SELECT count(*) FROM loans WHERE returned_at IS NOT NULL) AS returned,
       (SELECT count(*) FROM loans WHERE returned_at IS NULL AND due_at < now()) AS overdue;

\echo Every book has a valid primary genre association
SELECT count(*) AS books_without_primary_link
FROM books b
LEFT JOIN book_genres bg ON bg.book_id = b.id AND bg.genre_id = b.primary_genre_id
WHERE bg.book_id IS NULL;

\echo FK ON DELETE policies
SELECT c.conname,
       CASE c.confdeltype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT'
            WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' END AS on_delete,
       c.condeferrable AS deferrable
FROM pg_constraint c
JOIN pg_class t ON t.oid = c.conrelid
WHERE t.relnamespace = 'public'::regnamespace AND c.contype = 'f'
ORDER BY c.conname;
