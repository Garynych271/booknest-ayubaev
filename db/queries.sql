-- Twelve BookNest queries. These are independently prepared educational examples;
-- the teacher's original query list was not supplied.

\echo Q01 Catalog with author and aggregated genres
SELECT b.id, b.title, a.name AS author, primary_genre.code AS genre,
       string_agg(g.code, ', ' ORDER BY g.code) AS genres,
       b.available_copies > 0 AS available
FROM books b
JOIN authors a ON a.id = b.author_id
JOIN genres primary_genre ON primary_genre.id = b.primary_genre_id
JOIN book_genres bg ON bg.book_id = b.id
JOIN genres g ON g.id = bg.genre_id
GROUP BY b.id, a.name, primary_genre.code
ORDER BY b.title, b.id
LIMIT 5;

\echo Q02 Overdue loans with computed overdue days
SELECT l.id, p.display_name, b.title, l.due_at::date,
       current_date - l.due_at::date AS days_overdue
FROM loans l
JOIN users u ON u.id = l.user_id
JOIN profiles p ON p.user_id = u.id
JOIN books b ON b.id = l.book_id
WHERE l.returned_at IS NULL AND l.due_at < now()
ORDER BY l.due_at, l.id;

\echo Q03 Top authors by loans in the last 180 days, HAVING at least three
SELECT a.id, a.name, count(l.id) AS loan_count
FROM authors a
JOIN books b ON b.author_id = a.id
JOIN loans l ON l.book_id = b.id
WHERE l.issued_at >= now() - interval '180 days'
GROUP BY a.id, a.name
HAVING count(l.id) >= 3
ORDER BY loan_count DESC, a.name
LIMIT 5;

\echo Q04 Readers without loans via LEFT JOIN
SELECT u.id, u.email, p.display_name
FROM users u
JOIN profiles p ON p.user_id = u.id
LEFT JOIN loans l ON l.user_id = u.id
WHERE l.id IS NULL
ORDER BY u.id;

\echo Q05 Genre statistics
SELECT g.code, count(DISTINCT bg.book_id) AS book_count,
       sum(b.total_copies) AS total_copies
FROM genres g
LEFT JOIN book_genres bg ON bg.genre_id = g.id
LEFT JOIN books b ON b.id = bg.book_id
GROUP BY g.id, g.code
ORDER BY book_count DESC, g.code;

\echo Q06 Sorted pagination with total rows before LIMIT
SELECT b.id, b.title, b.year, count(*) OVER () AS total_matches
FROM books b
WHERE lower(b.title) LIKE 'booknest study book 1%'
ORDER BY b.year DESC, b.id
LIMIT 5 OFFSET 0;

\echo Q07 Three-entity JOIN for author, book and assigned genre
SELECT a.name AS author, b.title, g.name AS genre
FROM authors a
JOIN books b ON b.author_id = a.id
JOIN book_genres bg ON bg.book_id = b.id
JOIN genres g ON g.id = bg.genre_id
WHERE b.id <= 5
ORDER BY b.id, g.code;

\echo Q08 Available science-fiction books sorted by year
SELECT b.id, b.title, b.year, b.available_copies
FROM books b
JOIN genres g ON g.id = b.primary_genre_id
WHERE g.code = 'scifi' AND b.available_copies > 0
ORDER BY b.year DESC, b.id
LIMIT 10;

\echo Q09 Reader loan history with derived state
SELECT l.id, b.title, l.issued_at::date, l.due_at::date,
       CASE WHEN l.returned_at IS NOT NULL THEN 'returned'
            WHEN l.due_at < now() THEN 'overdue'
            ELSE 'active' END AS state
FROM loans l
JOIN books b ON b.id = l.book_id
WHERE l.user_id = 1
ORDER BY l.issued_at DESC, l.id;

\echo Q10 Computed available percentage
SELECT id, title, total_copies, available_copies,
       round(100.0 * available_copies / total_copies, 1) AS available_percent
FROM books
WHERE id <= 5
ORDER BY id;

\echo Q11 Books never borrowed via LEFT JOIN
SELECT b.id, b.title
FROM books b
LEFT JOIN loans l ON l.book_id = b.id
WHERE l.id IS NULL
ORDER BY b.id;

\echo Q12 Main catalog screen in one database request
WITH catalog AS (
    SELECT b.id, b.title, b.year, b.isbn, b.total_copies,
           b.available_copies, b.available_copies > 0 AS available,
           a.id AS author_id, a.name AS author_name,
           main_genre.code AS primary_genre,
           array_agg(g.code ORDER BY g.code) AS all_genres
    FROM books b
    JOIN authors a ON a.id = b.author_id
    JOIN genres main_genre ON main_genre.id = b.primary_genre_id
    JOIN book_genres bg ON bg.book_id = b.id
    JOIN genres g ON g.id = bg.genre_id
    WHERE b.available_copies > 0
    GROUP BY b.id, a.id, main_genre.code
)
SELECT *, count(*) OVER () AS total_matches
FROM catalog
ORDER BY title, id
LIMIT 20 OFFSET 0;
