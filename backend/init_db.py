"""Create missing database tables without changing existing data."""

import models  # noqa: F401 - registers all ORM tables
from flask import Flask

from app import app
from extensions import db


def initialize_database(application: Flask = app) -> None:
    with application.app_context():
        db.create_all()


def main() -> None:
    initialize_database()
    print("Database schema initialization completed.")


if __name__ == "__main__":
    main()
