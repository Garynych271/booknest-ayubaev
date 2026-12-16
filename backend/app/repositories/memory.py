from dataclasses import dataclass
from threading import RLock

from app.schemas.author import AuthorCreate, AuthorRead
from app.schemas.book import BookCreate


@dataclass(frozen=True)
class BookRecord:
    id: int
    title: str
    author_id: int
    genre: str
    year: int
    isbn: str
    total_copies: int
    available_copies: int


class DuplicateISBN(Exception):
    pass


class AuthorHasBooks(Exception):
    pass


class MemoryStore:
    def __init__(self) -> None:
        self._lock = RLock()
        self._authors: dict[int, AuthorRead] = {}
        self._books: dict[int, BookRecord] = {}
        self._next_author_id = 1
        self._next_book_id = 1

    def list_authors(self) -> list[AuthorRead]:
        with self._lock:
            return list(self._authors.values())

    def get_author(self, author_id: int) -> AuthorRead | None:
        with self._lock:
            return self._authors.get(author_id)

    def create_author(self, data: AuthorCreate) -> AuthorRead:
        with self._lock:
            author = AuthorRead(id=self._next_author_id, **data.model_dump())
            self._authors[author.id] = author
            self._next_author_id += 1
            return author

    def replace_author(self, author_id: int, data: AuthorCreate) -> AuthorRead | None:
        with self._lock:
            if author_id not in self._authors:
                return None
            author = AuthorRead(id=author_id, **data.model_dump())
            self._authors[author_id] = author
            return author

    def delete_author(self, author_id: int) -> bool:
        with self._lock:
            if author_id not in self._authors:
                return False
            if any(book.author_id == author_id for book in self._books.values()):
                raise AuthorHasBooks
            del self._authors[author_id]
            return True

    def list_books(self) -> list[BookRecord]:
        with self._lock:
            return list(self._books.values())

    def get_book(self, book_id: int) -> BookRecord | None:
        with self._lock:
            return self._books.get(book_id)

    def create_book(self, data: BookCreate) -> BookRecord:
        with self._lock:
            if any(book.isbn == data.isbn for book in self._books.values()):
                raise DuplicateISBN
            book = BookRecord(id=self._next_book_id, **data.model_dump())
            self._books[book.id] = book
            self._next_book_id += 1
            return book

    def replace_book(self, book_id: int, data: BookCreate) -> BookRecord | None:
        with self._lock:
            if book_id not in self._books:
                return None
            if any(book.id != book_id and book.isbn == data.isbn for book in self._books.values()):
                raise DuplicateISBN
            book = BookRecord(id=book_id, **data.model_dump())
            self._books[book_id] = book
            return book

    def delete_book(self, book_id: int) -> bool:
        with self._lock:
            return self._books.pop(book_id, None) is not None
