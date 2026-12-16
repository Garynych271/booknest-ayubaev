-- Three deliberately invalid INSERTs. Run with psql -v ON_ERROR_STOP=0;
-- errors are the expected result and are captured in docs/lab8a.
\echo Invalid 1: missing author (FOREIGN KEY)
INSERT INTO books (author_id, primary_genre_id, title, year, isbn,
                   total_copies, available_copies)
VALUES (9999, 1, 'Invalid author', 2000, '9789999990001', 1, 1);

\echo Invalid 2: duplicate ISBN (UNIQUE)
INSERT INTO books (author_id, primary_genre_id, title, year, isbn,
                   total_copies, available_copies)
VALUES (1, 1, 'Duplicate ISBN', 2000, '9780000000001', 1, 1);

\echo Invalid 3: due date precedes issue date (CHECK)
INSERT INTO loans (book_id, user_id, issued_at, due_at)
VALUES (1, 1, now(), now() - interval '1 day');

\echo Counts after rejected INSERTs
SELECT (SELECT count(*) FROM books) AS books, (SELECT count(*) FROM loans) AS loans;
