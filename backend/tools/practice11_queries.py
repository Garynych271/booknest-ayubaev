"""Run the Practice 11 SQL comparison and isolated N+1 demonstration."""

from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session, selectinload

from app.db.models import Book, Genre
from app.db.session import Settings


def main() -> None:
    engine = create_engine(Settings().database_url, echo=True)
    statements: list[str] = []

    @event.listens_for(engine, "before_cursor_execute")
    def record(_conn, _cursor, statement, _parameters, _context, _many) -> None:
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)

    q08 = (select(Book.id, Book.title, Book.year, Book.available_copies)
           .join(Genre, Genre.id == Book.primary_genre_id)
           .where(Genre.code == "scifi", Book.available_copies > 0)
           .order_by(Book.year.desc(), Book.id).limit(10))
    print("Q08 ORM SQL:", q08.compile(engine, compile_kwargs={"literal_binds": True}))
    with Session(engine) as db:
        rows = db.execute(q08).all()
        print("Q08 ORM ROWS:", len(rows))

    for label, eager in (("LAZY", False), ("SELECTINLOAD", True)):
        statements.clear()
        stmt = select(Book).order_by(Book.id).limit(5)
        if eager:
            stmt = stmt.options(selectinload(Book.author), selectinload(Book.genres))
        with Session(engine) as db:
            books = db.scalars(stmt).all()
            for book in books:
                print("BOOK", book.id, book.author.name, [genre.code for genre in book.genres])
        print(f"{label} BOOKS={len(books)} SELECT_COUNT={len(statements)}")
        for number, statement in enumerate(statements, 1):
            print(f"{label} SELECT {number}: {statement}")
    engine.dispose()


if __name__ == "__main__":
    main()
