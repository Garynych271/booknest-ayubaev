-- Books: supports a case-insensitive prefix search used by the catalog.
CREATE INDEX books_title_prefix_idx ON books (lower(title) text_pattern_ops);

-- Loans: only open loans need an ordered due-date lookup for overdue work.
CREATE INDEX loans_open_due_idx ON loans (due_at) WHERE returned_at IS NULL;

ANALYZE books;
ANALYZE loans;
