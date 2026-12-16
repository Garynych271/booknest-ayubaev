from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import problem
from app.db.models import Author, Book
from app.repositories.sql import AuthorRepository, BookRepository
from app.schemas.author import AuthorCreate, AuthorRead, AuthorUpdate
from app.schemas.book import BookCreate, BookRead, BookUpdate
from app.schemas.common import Page


def author_read(author: Author) -> AuthorRead:
    return AuthorRead.model_validate(author, from_attributes=True)


def book_read(book: Book) -> BookRead:
    genre = next(item.code for item in book.genres if item.id == book.primary_genre_id)
    return BookRead(
        id=book.id,
        title=book.title,
        author_id=book.author_id,
        author=author_read(book.author),
        genre=genre,
        year=book.year,
        isbn=book.isbn,
        total_copies=book.total_copies,
        available_copies=book.available_copies,
    )


class AuthorService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.authors = AuthorRepository(db)
        self.books = BookRepository(db)

    def list(self, q: str | None, sort: str, page: int, size: int) -> Page[AuthorRead]:
        items, total = self.authors.list(q, sort, page, size)
        return Page[AuthorRead](
            items=[author_read(item) for item in items], total=total, page=page, size=size
        )

    def get(self, author_id: int) -> AuthorRead:
        item = self.authors.get(author_id)
        if item is None:
            raise problem(404, ("path", "author_id"), "Author not found")
        return author_read(item)

    def create(self, data: AuthorCreate) -> AuthorRead:
        item = self.authors.create(data)
        self.db.commit()
        return author_read(item)

    def update(self, author_id: int, data: AuthorUpdate) -> AuthorRead:
        item = self.authors.get(author_id)
        if item is None:
            raise problem(404, ("path", "author_id"), "Author not found")
        try:
            merged = AuthorCreate.model_validate(
                {"name": item.name, "bio": item.bio, **data.model_dump(exclude_unset=True)}
            )
        except ValidationError as error:
            raise RequestValidationError(error.errors()) from error
        item.name, item.bio = merged.name, merged.bio
        self.db.commit()
        return author_read(item)

    def delete(self, author_id: int) -> None:
        item = self.authors.get(author_id)
        if item is None:
            raise problem(404, ("path", "author_id"), "Author not found")
        if self.authors.has_books(author_id):
            raise problem(409, ("path", "author_id"), "Author has books")
        self.authors.delete(item)
        try:
            self.db.commit()
        except IntegrityError as error:
            self.db.rollback()
            raise problem(409, ("path", "author_id"), "Author has books") from error

    def books_by_author(self, author_id: int, page: int, size: int) -> Page[BookRead]:
        self.get(author_id)
        items, total = self.books.list_by_author(author_id, page, size)
        return Page[BookRead](
            items=[book_read(item) for item in items], total=total, page=page, size=size
        )


class BookService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.books = BookRepository(db)
        self.authors = AuthorRepository(db)

    def list(
        self,
        q: str | None,
        genre: str | None,
        available_only: bool,
        sort: str,
        page: int,
        size: int,
    ) -> Page[BookRead]:
        items, total = self.books.list(q, genre, available_only, sort, page, size)
        return Page[BookRead](
            items=[book_read(item) for item in items], total=total, page=page, size=size
        )

    def get(self, book_id: int) -> BookRead:
        item = self.books.get(book_id)
        if item is None:
            raise problem(404, ("path", "book_id"), "Книга не найдена")
        return book_read(item)

    def create(self, data: BookCreate) -> BookRead:
        if self.authors.get(data.author_id) is None:
            raise problem(404, ("body", "author_id"), "Автор не найден")
        try:
            genre = self.books.genre(data.genre)
            item = self.books.create(data, genre.id)
            self.db.commit()
        except IntegrityError as error:
            self.db.rollback()
            raise problem(409, ("body", "isbn"), "ISBN уже существует") from error
        return book_read(self.books.get(item.id))

    def update(self, book_id: int, data: BookUpdate) -> BookRead:
        item = self.books.get(book_id)
        if item is None:
            raise problem(404, ("path", "book_id"), "Книга не найдена")
        current = {
            "title": item.title,
            "genre": next(g.code for g in item.genres if g.id == item.primary_genre_id),
            "year": item.year,
            "isbn": item.isbn,
            "author_id": item.author_id,
            "total_copies": item.total_copies,
            "available_copies": item.available_copies,
        }
        try:
            merged = BookCreate.model_validate({**current, **data.model_dump(exclude_unset=True)})
        except ValidationError as error:
            raise RequestValidationError(error.errors()) from error
        if self.authors.get(merged.author_id) is None:
            raise problem(404, ("body", "author_id"), "Автор не найден")
        genre = self.books.genre(merged.genre)
        for key, value in merged.model_dump(exclude={"genre"}).items():
            setattr(item, key, value)
        item.primary_genre_id = genre.id
        try:
            self.books.add_genre(item.id, genre.id)
            self.db.commit()
        except IntegrityError as error:
            self.db.rollback()
            raise problem(409, ("body", "isbn"), "ISBN уже существует") from error
        return book_read(self.books.get(item.id))

    def delete(self, book_id: int) -> None:
        item = self.books.get(book_id)
        if item is None:
            raise problem(404, ("path", "book_id"), "Книга не найдена")
        self.books.delete(item)
        try:
            self.db.commit()
        except IntegrityError as error:
            self.db.rollback()
            raise problem(409, ("path", "book_id"), "Книга имеет выдачи") from error
