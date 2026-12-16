"""Add credentials and role to users without inventing passwords for seed rows."""

import sqlalchemy as sa

from alembic import op

revision = "003_user_auth"
down_revision = "002_book_summary_indexes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("role", sa.Text(), nullable=False,
                                    server_default=sa.text("'member'")))
    op.create_check_constraint("users_role_ck", "users", "role IN ('member', 'librarian')")


def downgrade() -> None:
    op.drop_constraint("users_role_ck", "users", type_="check")
    op.drop_column("users", "role")
    op.drop_column("users", "password_hash")
