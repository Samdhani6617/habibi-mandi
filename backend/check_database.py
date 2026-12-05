"""Perform a read-only database connectivity check without displaying the URL."""
import sys

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app import app
from extensions import db


def main():
    try:
        with app.app_context():
            with db.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
                dialect = db.engine.dialect.name
        print(f"Database connectivity check passed (dialect: {dialect}).")
        return 0
    except SQLAlchemyError as exc:
        # Avoid printing exception details, which may contain connection data.
        print(f"Database connectivity check failed ({type(exc).__name__}).", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
