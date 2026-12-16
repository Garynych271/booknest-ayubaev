from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session, selectinload

from app.db.models import Author, Book, BookGenre, Genre, Loan, User
from app.schemas.author import AuthorCreate
from app.schemas.book import BookCreate


def order_columns(sort: str, columns: dict[str, object], tie_breaker: object) -> list[object]:
    result = []
    for term in sort.split(","):
        column = columns[term.lstrip("-")]
        result.append(column.desc() if term.startswith("-") else column.asc())
    if "id" not in {term.lstrip("-") for term in sort.split(",")}:
        result.append(tie_breaker.asc())
    return result


def like_pattern(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


class AuthorRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self, q: str | None, sort: str, page: int, size: int) -> tuple[list[Author], int]:
        conditions = [Author.name.ilike(like_pattern(q), escape="\\")] if q else []
        total = self.db.scalar(select(func.count(Author.id)).where(*conditions)) or 0
        stmt = (
            select(Author)
            .where(*conditions)
            .order_by(
                *order_columns(
                    sort,
                    {"id": Author.id, "name": Author.name},
                    Author.id,
                )
            )
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt)), total

    def get(self, author_id: int) -> Author | None:
        return self.db.get(Author, author_id)

    def create(self, data: AuthorCreate) -> Author:
        author = Author(**data.model_dump())
        self.db.add(author)
        self.db.flush()
        return author

    def update(self, author: Author, data: AuthorCreate) -> Author:
        author.name, author.bio = data.name, data.bio
        self.db.flush()
        return author

    def has_books(self, author_id: int) -> bool:
        return (
            self.db.scalar(select(Book.id).where(Book.author_id == author_id).limit(1)) is not None
        )

    def delete(self, author: Author) -> None:
        self.db.delete(author)


class BookRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(
        self,
        q: str | None,
        genre: str | None,
        available_only: bool,
        sort: str,
        page: int,
        size: int,
    ) -> tuple[list[Book], int]:
        conditions = []
        if q:
            pattern = like_pattern(q)
            conditions.append(or_(Book.title.ilike(pattern, escape="\\"),
                                  Author.name.ilike(pattern, escape="\\")))
        if genre:
            conditions.append(Genre.code == genre)
        if available_only:
            conditions.append(Book.available_copies > 0)
        base = select(Book.id).join(Author).join(Genre, Genre.id == Book.primary_genre_id)
        base = base.where(*conditions)
        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0
        stmt = (
            select(Book)
            .join(Author)
            .join(Genre, Genre.id == Book.primary_genre_id)
            .where(*conditions)
            .options(selectinload(Book.author), selectinload(Book.genres))
            .order_by(
                *order_columns(
                    sort,
                    {"id": Book.id, "title": Book.title, "year": Book.year, "isbn": Book.isbn},
                    Book.id,
                )
            )
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt)), total

    def list_by_author(self, author_id: int, page: int, size: int) -> tuple[list[Book], int]:
        total = self.db.scalar(select(func.count(Book.id)).where(Book.author_id == author_id)) or 0
        stmt = (
            select(Book)
            .where(Book.author_id == author_id)
            .options(selectinload(Book.author), selectinload(Book.genres))
            .order_by(Book.id)
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt)), total

    def get(self, book_id: int) -> Book | None:
        return self.db.scalar(
            select(Book)
            .options(selectinload(Book.author), selectinload(Book.genres))
            .where(Book.id == book_id)
            .execution_options(populate_existing=True)
        )

    def genre(self, code: str) -> Genre:
        self.db.execute(
            pg_insert(Genre)
            .values(code=code, name=code)
            .on_conflict_do_nothing(index_elements=[Genre.code])
        )
        return self.db.scalar(select(Genre).where(Genre.code == code))

    def add_genre(self, book_id: int, genre_id: int) -> None:
        self.db.execute(
            pg_insert(BookGenre)
            .values(book_id=book_id, genre_id=genre_id)
            .on_conflict_do_nothing(index_elements=[BookGenre.book_id, BookGenre.genre_id])
        )

    def create(self, data: BookCreate, genre_id: int) -> Book:
        values = data.model_dump(exclude={"genre"})
        book = Book(**values, primary_genre_id=genre_id)
        self.db.add(book)
        self.db.flush()
        self.add_genre(book.id, genre_id)
        return book

    def update(self, book: Book, data: BookCreate, genre_id: int) -> Book:
        for key, value in data.model_dump(exclude={"genre"}).items():
            setattr(book, key, value)
        book.primary_genre_id = genre_id
        self.add_genre(book.id, genre_id)
        self.db.flush()
        return book

    def delete(self, book: Book) -> None:
        self.db.delete(book)


class LoanRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def user_exists(self, user_id: int) -> bool:
        return self.db.get(User, user_id) is not None

    def book_exists(self, book_id: int) -> bool:
        return self.db.get(Book, book_id) is not None

    def reserve(self, book_id: int) -> bool:
        stmt = (
            update(Book)
            .where(Book.id == book_id, Book.available_copies > 0)
            .values(available_copies=Book.available_copies - 1)
            .returning(Book.id)
        )
        return self.db.scalar(stmt) is not None

    def issue(self, book_id: int, user_id: int, issued_at: datetime, due_at: datetime) -> Loan:
        loan = Loan(book_id=book_id, user_id=user_id, issued_at=issued_at, due_at=due_at)
        self.db.add(loan)
        self.db.flush()
        return loan

    def list(self, page: int, size: int) -> tuple[list[Loan], int]:
        total = self.db.scalar(select(func.count(Loan.id))) or 0
        items = list(self.db.scalars(select(Loan).order_by(Loan.id)
                                     .offset((page - 1) * size).limit(size)))
        return items, total

    def return_loan(self, loan_id: int, returned_at: datetime) -> bool:
        book_id = self.db.scalar(update(Loan).where(Loan.id == loan_id,
                                                   Loan.returned_at.is_(None))
                                 .values(returned_at=returned_at).returning(Loan.book_id))
        if book_id is None:
            return False
        self.db.execute(update(Book).where(Book.id == book_id)
                        .values(available_copies=Book.available_copies + 1))
        return True
