-- Synthetic educational data, not a teacher-provided dataset. Run once after schema.sql.
BEGIN;

INSERT INTO authors (name, bio) VALUES
    ('Stanislaw Lem', 'Science-fiction author'),
    ('Ursula K. Le Guin', 'Fiction writer'),
    ('Ada Lovelace', 'Mathematician'),
    ('Mary Shelley', 'Novelist'),
    ('Donald Knuth', 'Computer scientist');

INSERT INTO genres (code, name) VALUES
    ('scifi', 'Science fiction'),
    ('history', 'History'),
    ('poetry', 'Poetry'),
    ('cs', 'Computer science'),
    ('fantasy', 'Fantasy');

INSERT INTO books (author_id, primary_genre_id, title, year, isbn,
                   total_copies, available_copies)
SELECT ((n - 1) % 5) + 1,
       ((n - 1) % 4) + 1,
       'BookNest study book ' || lpad(n::text, 2, '0'),
       1990 + n,
       '978000000' || lpad(n::text, 4, '0'),
       3, 3
FROM generate_series(1, 30) AS n;

-- Every book has exactly one designated primary association; some have a second genre.
INSERT INTO book_genres (book_id, genre_id)
SELECT id, primary_genre_id FROM books;

INSERT INTO book_genres (book_id, genre_id)
SELECT id, 5 FROM books WHERE id % 3 = 0;

INSERT INTO users (email)
SELECT 'reader' || lpad(n::text, 2, '0') || '@example.test'
FROM generate_series(1, 10) AS n;

INSERT INTO profiles (user_id, display_name)
SELECT id, 'Reader ' || lpad(id::text, 2, '0') FROM users;

INSERT INTO loans (book_id, user_id, issued_at, due_at, returned_at)
SELECT n,
       ((n - 1) % 8) + 1,
       CASE WHEN n <= 8 THEN now() - interval '60 days'
            WHEN n <= 14 THEN now() - interval '35 days'
            ELSE now() - interval '2 days' END,
       CASE WHEN n <= 8 THEN now() - interval '46 days'
            WHEN n <= 14 THEN now() - interval '20 days'
            ELSE now() + interval '12 days' END,
       CASE WHEN n <= 8 THEN now() - interval '50 days' ELSE NULL END
FROM generate_series(1, 20) AS n;

UPDATE books AS b
SET available_copies = b.total_copies - (
    SELECT count(*) FROM loans AS l
    WHERE l.book_id = b.id AND l.returned_at IS NULL
);

COMMIT;
