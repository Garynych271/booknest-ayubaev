-- A two-step loan operation followed by ROLLBACK. No persistent data is changed.
\echo Before transaction
SELECT available_copies FROM books WHERE id = 30;
SELECT count(*) AS loan_count FROM loans WHERE book_id = 30;

BEGIN;
UPDATE books SET available_copies = available_copies - 1
WHERE id = 30 AND available_copies > 0
RETURNING id, available_copies;
INSERT INTO loans (book_id, user_id, issued_at, due_at)
VALUES (30, 9, now(), now() + interval '14 days')
RETURNING id, book_id, user_id;
\echo During transaction
SELECT available_copies FROM books WHERE id = 30;
SELECT count(*) AS loan_count FROM loans WHERE book_id = 30;
ROLLBACK;

\echo After ROLLBACK
SELECT available_copies FROM books WHERE id = 30;
SELECT count(*) AS loan_count FROM loans WHERE book_id = 30;
