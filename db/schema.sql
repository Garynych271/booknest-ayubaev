-- BookNest Lab 8A. Run only in a dedicated, empty educational database.
BEGIN;

CREATE TABLE authors (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    bio text,
    CONSTRAINT authors_name_nonblank_ck CHECK (length(btrim(name)) BETWEEN 1 AND 120),
    CONSTRAINT authors_bio_length_ck CHECK (bio IS NULL OR length(bio) <= 1000)
);

CREATE TABLE genres (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code text NOT NULL,
    name text NOT NULL,
    CONSTRAINT genres_code_uniq UNIQUE (code),
    CONSTRAINT genres_name_uniq UNIQUE (name),
    CONSTRAINT genres_code_ck CHECK (code ~ '^[a-z][a-z0-9_]{1,29}$'),
    CONSTRAINT genres_name_nonblank_ck CHECK (length(btrim(name)) BETWEEN 1 AND 80)
);

CREATE TABLE books (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id integer NOT NULL,
    primary_genre_id integer NOT NULL,
    title text NOT NULL,
    year integer NOT NULL,
    isbn varchar(13) NOT NULL,
    total_copies integer NOT NULL DEFAULT 1,
    available_copies integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT books_author_fk FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE RESTRICT,
    CONSTRAINT books_isbn_uniq UNIQUE (isbn),
    CONSTRAINT books_title_nonblank_ck CHECK (length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT books_year_ck CHECK (year BETWEEN 1450 AND 2100),
    CONSTRAINT books_isbn_ck CHECK (isbn ~ '^[0-9]{13}$'),
    CONSTRAINT books_total_copies_ck CHECK (total_copies BETWEEN 1 AND 100),
    CONSTRAINT books_available_copies_ck CHECK (available_copies BETWEEN 0 AND total_copies)
);

CREATE TABLE book_genres (
    book_id integer NOT NULL,
    genre_id integer NOT NULL,
    CONSTRAINT book_genres_pk PRIMARY KEY (book_id, genre_id),
    CONSTRAINT book_genres_book_fk FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
    CONSTRAINT book_genres_genre_fk FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE RESTRICT
);

ALTER TABLE books ADD CONSTRAINT books_primary_genre_fk
    FOREIGN KEY (id, primary_genre_id)
    REFERENCES book_genres (book_id, genre_id)
    ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL,
    is_active boolean NOT NULL DEFAULT true,
    CONSTRAINT users_email_uniq UNIQUE (email),
    CONSTRAINT users_email_format_ck CHECK (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

CREATE TABLE profiles (
    user_id integer PRIMARY KEY,
    display_name text NOT NULL,
    phone text,
    CONSTRAINT profiles_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT profiles_display_name_ck CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
    CONSTRAINT profiles_phone_ck CHECK (phone IS NULL OR length(phone) BETWEEN 7 AND 30)
);

CREATE TABLE loans (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id integer NOT NULL,
    user_id integer NOT NULL,
    issued_at timestamptz NOT NULL,
    due_at timestamptz NOT NULL,
    returned_at timestamptz,
    CONSTRAINT loans_book_fk FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE RESTRICT,
    CONSTRAINT loans_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT loans_dates_ck CHECK (due_at > issued_at),
    CONSTRAINT loans_returned_ck CHECK (returned_at IS NULL OR returned_at >= issued_at)
);

COMMIT;
