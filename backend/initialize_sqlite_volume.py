"""Safely copy the existing SQLite database to a new persistent-volume path."""
import argparse
import os
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

from sqlalchemy.engine import make_url


def _read_only_connection(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)


def _table_counts(connection):
    table_names = [
        row[0]
        for row in connection.execute(
            "SELECT name FROM sqlite_master "
            "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
    ]
    return {
        name: connection.execute(
            'SELECT COUNT(*) FROM "{}"'.format(name.replace('"', '""'))
        ).fetchone()[0]
        for name in table_names
    }


def target_path_from_database_url(database_url):
    if not database_url:
        raise ValueError("Set DATABASE_URL to the persistent SQLite database path.")
    url = make_url(database_url)
    absolute_path = bool(url.database and os.path.isabs(url.database))
    if os.name == "nt" and absolute_path:
        absolute_path = bool(os.path.splitdrive(url.database)[0])
    if url.drivername != "sqlite" or not absolute_path:
        raise ValueError("DATABASE_URL must be an absolute SQLite URL, such as sqlite:////data/habibi_mandi.db.")
    return Path(url.database)


def copy_database(source_path, target_path):
    source_path = Path(source_path).resolve()
    target_path = Path(target_path).resolve()
    if source_path == target_path:
        raise ValueError("Source and destination database paths must be different.")
    if not source_path.is_file():
        raise FileNotFoundError("Source SQLite database was not found.")
    if not target_path.parent.is_dir():
        raise FileNotFoundError("Destination directory does not exist; verify the volume is mounted.")
    if target_path.exists():
        raise FileExistsError("Destination already exists; refusing to overwrite it.")

    with closing(_read_only_connection(source_path)) as source:
        source_integrity = source.execute("PRAGMA integrity_check").fetchone()[0]
        if source_integrity != "ok":
            raise sqlite3.DatabaseError("Source SQLite integrity check failed.")
        expected_counts = _table_counts(source)

        temp_fd, temp_name = tempfile.mkstemp(
            prefix=".habibi-sqlite-copy-", suffix=".db", dir=str(target_path.parent)
        )
        os.close(temp_fd)
        temp_path = Path(temp_name)
        try:
            with closing(sqlite3.connect(str(temp_path))) as destination:
                source.backup(destination)
                destination_integrity = destination.execute("PRAGMA integrity_check").fetchone()[0]
                actual_counts = _table_counts(destination)
            if destination_integrity != "ok":
                raise sqlite3.DatabaseError("Copied SQLite integrity check failed.")
            if actual_counts != expected_counts:
                raise sqlite3.DatabaseError("Source and copied table counts do not match.")

            # Linking publishes the verified copy atomically and fails if a destination appeared meanwhile.
            os.link(str(temp_path), str(target_path))
        finally:
            try:
                temp_path.unlink()
            except FileNotFoundError:
                pass

    return expected_counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--source",
        default=str(Path(__file__).with_name("habibi_mandi.db")),
        help="Path to the existing SQLite database (read-only).",
    )
    parser.add_argument(
        "--target",
        help="Destination path; defaults to the absolute SQLite path in DATABASE_URL.",
    )
    args = parser.parse_args()

    try:
        destination = Path(args.target) if args.target else target_path_from_database_url(
            os.environ.get("DATABASE_URL", "")
        )
        counts = copy_database(args.source, destination)
    except (OSError, ValueError, sqlite3.Error) as exc:
        parser.exit(1, "Database copy stopped safely: {}\n".format(exc))

    print("SQLite copy verified. Source database was not modified.")
    print("Destination: {}".format(destination))
    for table, count in counts.items():
        print("{}: {}".format(table, count))


if __name__ == "__main__":
    main()
