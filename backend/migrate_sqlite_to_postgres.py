"""
One-time, additive SQLite-to-PostgreSQL migration helper.

Usage:
  set DATABASE_URL=postgresql+psycopg2://...
  python migrate_sqlite_to_postgres.py

Creates the target tables, copies existing rows, and does not modify or
delete the source SQLite database.
"""
import os
import sys
from sqlalchemy import create_engine, inspect, text

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SOURCE_DB = os.path.abspath(os.path.join(os.path.dirname(__file__), "habibi_mandi.db"))

TABLE_ORDER = [
    "users", "admins", "addresses", "categories", "food_items", "food_variants",
    "cart_items", "orders", "order_items", "payments", "reservations",
    "reviews", "contact_messages", "restaurant_settings",
]


def main():
    target_url = os.environ.get("DATABASE_URL", "")
    if not target_url:
        raise SystemExit("Set DATABASE_URL to a PostgreSQL database URL.")
    if target_url.startswith("postgres://"):
        target_url = target_url.replace("postgres://", "postgresql+psycopg2://", 1)
    if not target_url.startswith("postgresql"):
        raise SystemExit("DATABASE_URL must point to PostgreSQL for this migration.")
    if not os.path.exists(SOURCE_DB):
        raise SystemExit(f"Source SQLite database not found: {SOURCE_DB}")

    source = create_engine(f"sqlite:///{SOURCE_DB}")
    target = create_engine(target_url, pool_pre_ping=True)

    sys.path.insert(0, os.path.dirname(__file__))
    from app import create_app
    app = create_app()
    with app.app_context():
        from extensions import db
        db.create_all()

        source_inspector = inspect(source)
        target_inspector = inspect(target)
        source_tables = set(source_inspector.get_table_names())

        with source.connect() as source_conn, target.begin() as target_conn:
            target_tables = set(target_inspector.get_table_names())
            existing_counts = {
                table_name: target_conn.execute(text(f"SELECT COUNT(*) FROM {table_name}")).scalar()
                for table_name in TABLE_ORDER
                if table_name in target_tables
            }
            if any(count and count > 0 for count in existing_counts.values()):
                raise SystemExit(
                    "Refusing to migrate: the target PostgreSQL database already contains rows."
                )
            for table_name in TABLE_ORDER:
                if table_name not in source_tables or table_name not in target_tables:
                    continue

                source_table = __import__("sqlalchemy").Table(
                    table_name, __import__("sqlalchemy").MetaData(), autoload_with=source
                )
                target_table = __import__("sqlalchemy").Table(
                    table_name, __import__("sqlalchemy").MetaData(), autoload_with=target
                )
                rows = source_conn.execute(source_table.select()).mappings().all()
                if not rows:
                    continue
                target_conn.execute(target_table.insert(), [dict(row) for row in rows])
                if "id" in target_table.c:
                    target_conn.execute(text(
                        f"SELECT setval(pg_get_serial_sequence('{table_name}', 'id'), "
                        f"COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM {table_name}"
                    ))
        print("Migration copy completed. Source SQLite database was not modified.")


if __name__ == "__main__":
    main()
