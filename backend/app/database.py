"""Bounded PostgreSQL connectivity probe; no business queries are exposed."""
import psycopg
from app.config import settings


def database_is_reachable() -> bool:
    """Check connectivity using a short timeout and a read-only constant query."""
    if not settings.database_url:
        return False
    try:
        with psycopg.connect(settings.database_url, connect_timeout=3) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                return cursor.fetchone() == (1,)
    except psycopg.Error:
        return False
