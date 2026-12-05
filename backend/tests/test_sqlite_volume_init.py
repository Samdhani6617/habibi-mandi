import os
import sqlite3
from pathlib import Path

import pytest
from sqlalchemy.engine import make_url

from initialize_sqlite_volume import copy_database, target_path_from_database_url


def make_source_database(path):
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL)")
        connection.execute(
            "CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL "
            "REFERENCES users(id), amount INTEGER NOT NULL)"
        )
        connection.execute("CREATE INDEX ix_orders_user_id ON orders(user_id)")
        connection.execute("INSERT INTO users VALUES (1, 'user@example.test')")
        connection.execute("INSERT INTO orders VALUES (3, 1, 1500)")


def test_copy_preserves_schema_and_records_without_modifying_source(tmp_path):
    source = tmp_path / "source.db"
    target = tmp_path / "volume" / "habibi_mandi.db"
    target.parent.mkdir()
    make_source_database(source)

    counts = copy_database(source, target)

    assert counts == {"orders": 1, "users": 1}
    with sqlite3.connect(source) as source_db, sqlite3.connect(target) as target_db:
        assert source_db.execute("SELECT * FROM orders").fetchall() == [(3, 1, 1500)]
        assert target_db.execute("SELECT * FROM orders").fetchall() == [(3, 1, 1500)]
        assert target_db.execute(
            "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'ix_orders_user_id'"
        ).fetchone() == ("ix_orders_user_id",)


def test_copy_refuses_to_overwrite_existing_destination(tmp_path):
    source = tmp_path / "source.db"
    target = tmp_path / "existing.db"
    make_source_database(source)
    with sqlite3.connect(target) as connection:
        connection.execute("CREATE TABLE keep_me (value TEXT)")
        connection.execute("INSERT INTO keep_me VALUES ('preserve')")

    with pytest.raises(FileExistsError):
        copy_database(source, target)

    with sqlite3.connect(target) as connection:
        assert connection.execute("SELECT value FROM keep_me").fetchone() == ("preserve",)


def test_target_path_requires_absolute_sqlite_url():
    database_url = "sqlite:////data/habibi_mandi.db"
    if os.name == "nt":
        with pytest.raises(ValueError):
            target_path_from_database_url(database_url)
    else:
        target = target_path_from_database_url(database_url)
        assert target == Path(make_url(database_url).database)
        assert target.is_absolute()
    with pytest.raises(ValueError):
        target_path_from_database_url("sqlite:///relative.db")
