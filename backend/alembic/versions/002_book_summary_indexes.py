"""Add an optional book summary and the two Lab 8A indexes."""

import sqlalchemy as sa

from alembic import op

revision = "002_book_summary_indexes"
down_revision = "001_lab8a_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("books", sa.Column("summary", sa.Text(), nullable=True))
    op.execute("CREATE INDEX books_title_prefix_idx ON books (lower(title) text_pattern_ops)")
    op.execute("CREATE INDEX loans_open_due_idx ON loans (due_at) WHERE returned_at IS NULL")


def downgrade() -> None:
    op.execute("DROP INDEX loans_open_due_idx")
    op.execute("DROP INDEX books_title_prefix_idx")
    op.drop_column("books", "summary")
