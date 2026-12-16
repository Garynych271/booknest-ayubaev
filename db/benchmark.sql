-- Optional practice-10 challenge. Run once in the dedicated educational database.
-- The 500,000 rows are isolated from the seven production-shaped tables.
CREATE SCHEMA lab8a_benchmark;

CREATE TABLE lab8a_benchmark.books (
    id integer PRIMARY KEY,
    author_id integer NOT NULL,
    primary_genre_id integer NOT NULL,
    title text NOT NULL,
    year integer NOT NULL,
    available_copies integer NOT NULL
);

CREATE TABLE lab8a_benchmark.book_genres (
    book_id integer PRIMARY KEY,
    genre_id integer NOT NULL
);

INSERT INTO lab8a_benchmark.books
SELECT n, ((n - 1) % 5) + 1, ((n - 1) % 4) + 1,
       'BookNest study book ' || lpad(n::text, 6, '0'),
       1980 + (n % 46), (n % 3)
FROM generate_series(1, 500000) AS n;

INSERT INTO lab8a_benchmark.book_genres
SELECT id, primary_genre_id FROM lab8a_benchmark.books;

ANALYZE lab8a_benchmark.books;
ANALYZE lab8a_benchmark.book_genres;

\echo Benchmark row counts
SELECT (SELECT count(*) FROM lab8a_benchmark.books) AS books,
       (SELECT count(*) FROM lab8a_benchmark.book_genres) AS links;

\echo Main-screen query before title index
EXPLAIN (ANALYZE, BUFFERS)
WITH catalog AS (
    SELECT b.id, b.title, b.year, b.available_copies > 0 AS available,
           a.name AS author_name, main_genre.code AS primary_genre,
           array_agg(g.code ORDER BY g.code) AS all_genres
    FROM lab8a_benchmark.books b
    JOIN authors a ON a.id = b.author_id
    JOIN genres main_genre ON main_genre.id = b.primary_genre_id
    JOIN lab8a_benchmark.book_genres bg ON bg.book_id = b.id
    JOIN genres g ON g.id = bg.genre_id
    WHERE lower(b.title) LIKE 'booknest study book 4999%'
      AND b.available_copies > 0
    GROUP BY b.id, b.title, b.year, b.available_copies, a.name, main_genre.code
)
SELECT *, count(*) OVER () AS total_matches
FROM catalog
ORDER BY title, id
LIMIT 20;

CREATE INDEX benchmark_title_prefix_idx
    ON lab8a_benchmark.books (lower(title) text_pattern_ops);
ANALYZE lab8a_benchmark.books;

\echo Main-screen query after title index
EXPLAIN (ANALYZE, BUFFERS)
WITH catalog AS (
    SELECT b.id, b.title, b.year, b.available_copies > 0 AS available,
           a.name AS author_name, main_genre.code AS primary_genre,
           array_agg(g.code ORDER BY g.code) AS all_genres
    FROM lab8a_benchmark.books b
    JOIN authors a ON a.id = b.author_id
    JOIN genres main_genre ON main_genre.id = b.primary_genre_id
    JOIN lab8a_benchmark.book_genres bg ON bg.book_id = b.id
    JOIN genres g ON g.id = bg.genre_id
    WHERE lower(b.title) LIKE 'booknest study book 4999%'
      AND b.available_copies > 0
    GROUP BY b.id, b.title, b.year, b.available_copies, a.name, main_genre.code
)
SELECT *, count(*) OVER () AS total_matches
FROM catalog
ORDER BY title, id
LIMIT 20;
