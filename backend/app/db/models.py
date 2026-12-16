from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Author(Base):
    __tablename__ = "authors"
    __table_args__ = (
        CheckConstraint("length(btrim(name)) BETWEEN 1 AND 120", name="authors_name_nonblank_ck"),
        CheckConstraint("bio IS NULL OR length(bio) <= 1000", name="authors_bio_length_ck"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    bio: Mapped[str | None] = mapped_column(Text)
    books: Mapped[list["Book"]] = relationship(back_populates="author", passive_deletes=True)


class Genre(Base):
    __tablename__ = "genres"
    __table_args__ = (
        UniqueConstraint("code", name="genres_code_uniq"),
        UniqueConstraint("name", name="genres_name_uniq"),
        CheckConstraint("code ~ '^[a-z][a-z0-9_]{1,29}$'", name="genres_code_ck"),
        CheckConstraint("length(btrim(name)) BETWEEN 1 AND 80", name="genres_name_nonblank_ck"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    book_genres: Mapped[list["BookGenre"]] = relationship(
        back_populates="genre", passive_deletes=True
    )
    books: Mapped[list["Book"]] = relationship(
        secondary="book_genres",
        back_populates="genres",
        viewonly=True,
        primaryjoin="Genre.id == BookGenre.genre_id",
        secondaryjoin="Book.id == BookGenre.book_id",
    )


class Book(Base):
    __tablename__ = "books"
    __table_args__ = (
        ForeignKeyConstraint(
            ["id", "primary_genre_id"],
            ["book_genres.book_id", "book_genres.genre_id"],
            name="books_primary_genre_fk",
            deferrable=True,
            initially="DEFERRED",
            ondelete="NO ACTION",
            use_alter=True,
        ),
        UniqueConstraint("isbn", name="books_isbn_uniq"),
        CheckConstraint("length(btrim(title)) BETWEEN 1 AND 200", name="books_title_nonblank_ck"),
        CheckConstraint("year BETWEEN 1450 AND 2100", name="books_year_ck"),
        CheckConstraint("isbn ~ '^[0-9]{13}$'", name="books_isbn_ck"),
        CheckConstraint("total_copies BETWEEN 1 AND 100", name="books_total_copies_ck"),
        CheckConstraint(
            "available_copies BETWEEN 0 AND total_copies", name="books_available_copies_ck"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    author_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("authors.id", ondelete="RESTRICT", name="books_author_fk"),
        nullable=False,
    )
    primary_genre_id: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    isbn: Mapped[str] = mapped_column(String(13), nullable=False)
    total_copies: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("1"))
    available_copies: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("1"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    summary: Mapped[str | None] = mapped_column(Text)
    author: Mapped[Author] = relationship(back_populates="books")
    book_genres: Mapped[list["BookGenre"]] = relationship(
        back_populates="book", foreign_keys="BookGenre.book_id", passive_deletes=True
    )
    genres: Mapped[list[Genre]] = relationship(
        secondary="book_genres",
        back_populates="books",
        viewonly=True,
        primaryjoin="Book.id == BookGenre.book_id",
        secondaryjoin="Genre.id == BookGenre.genre_id",
    )
    loans: Mapped[list["Loan"]] = relationship(back_populates="book", passive_deletes=True)


class BookGenre(Base):
    __tablename__ = "book_genres"

    book_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("books.id", ondelete="CASCADE", name="book_genres_book_fk"),
        primary_key=True,
    )
    genre_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("genres.id", ondelete="RESTRICT", name="book_genres_genre_fk"),
        primary_key=True,
    )
    book: Mapped[Book] = relationship(back_populates="book_genres", foreign_keys=[book_id])
    genre: Mapped[Genre] = relationship(back_populates="book_genres")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("email", name="users_email_uniq"),
        CheckConstraint(
            "email ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'",
            name="users_email_format_ck",
        ),
        CheckConstraint("role IN ('member', 'librarian')", name="users_role_ck"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    password_hash: Mapped[str | None] = mapped_column(Text)
    role: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'member'"))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    profile: Mapped["Profile | None"] = relationship(
        back_populates="user", uselist=False, passive_deletes=True
    )
    loans: Mapped[list["Loan"]] = relationship(back_populates="user", passive_deletes=True)


class Profile(Base):
    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint(
            "length(btrim(display_name)) BETWEEN 1 AND 120", name="profiles_display_name_ck"
        ),
        CheckConstraint(
            "phone IS NULL OR length(phone) BETWEEN 7 AND 30", name="profiles_phone_ck"
        ),
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE", name="profiles_user_fk"),
        primary_key=True,
    )
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str | None] = mapped_column(Text)
    user: Mapped[User] = relationship(back_populates="profile")


class Loan(Base):
    __tablename__ = "loans"
    __table_args__ = (
        CheckConstraint("due_at > issued_at", name="loans_dates_ck"),
        CheckConstraint(
            "returned_at IS NULL OR returned_at >= issued_at", name="loans_returned_ck"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    book_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("books.id", ondelete="RESTRICT", name="loans_book_fk"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT", name="loans_user_fk"), nullable=False
    )
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    book: Mapped[Book] = relationship(back_populates="loans")
    user: Mapped[User] = relationship(back_populates="loans")


Index(
    "books_title_prefix_idx",
    func.lower(Book.title).label("lower"),
    postgresql_ops={"lower": "text_pattern_ops"},
)
Index("loans_open_due_idx", Loan.due_at, postgresql_where=Loan.returned_at.is_(None))
