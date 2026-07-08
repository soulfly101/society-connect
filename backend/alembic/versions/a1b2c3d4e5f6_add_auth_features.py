"""add auth features: email verification, password reset, is_admin

Revision ID: a1b2c3d4e5f6
Revises: c0878746161f
Create Date: 2026-06-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = 'c0878746161f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _column_exists(table: str, column: str) -> bool:
    bind = op.get_bind()
    insp = inspect(bind)
    return any(c["name"] == column for c in insp.get_columns(table))


def _table_exists(table: str) -> bool:
    bind = op.get_bind()
    insp = inspect(bind)
    return table in insp.get_table_names()


def upgrade() -> None:
    if not _column_exists('users', 'is_admin'):
        op.add_column('users', sa.Column('is_admin', sa.Boolean(), nullable=False, server_default='false'))
    if not _column_exists('users', 'email_verified'):
        op.add_column('users', sa.Column('email_verified', sa.Boolean(), nullable=False, server_default='false'))
    if not _column_exists('users', 'email_verification_token'):
        op.add_column('users', sa.Column('email_verification_token', sa.String(), nullable=True))

    if not _table_exists('password_reset_tokens'):
        op.create_table(
            'password_reset_tokens',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('token', sa.String(), nullable=False),
            sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('used', sa.Boolean(), nullable=False, server_default='false'),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_password_reset_tokens_id', 'password_reset_tokens', ['id'], unique=False)
        op.create_index('ix_password_reset_tokens_token', 'password_reset_tokens', ['token'], unique=False)


def downgrade() -> None:
    if _table_exists('password_reset_tokens'):
        op.drop_index('ix_password_reset_tokens_token', table_name='password_reset_tokens')
        op.drop_index('ix_password_reset_tokens_id', table_name='password_reset_tokens')
        op.drop_table('password_reset_tokens')
    if _column_exists('users', 'email_verification_token'):
        op.drop_column('users', 'email_verification_token')
    if _column_exists('users', 'email_verified'):
        op.drop_column('users', 'email_verified')
    if _column_exists('users', 'is_admin'):
        op.drop_column('users', 'is_admin')
