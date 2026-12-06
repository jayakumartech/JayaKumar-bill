"""Small, bounded PostgreSQL connectivity probe.

This module intentionally exposes no query or write API. It is only used by
readiness checks until authentication and tenant-scoped business endpoints
have been implemented and reviewed.
"""
import psycopg
from psycopg import OperationalError

from app.config import settings


def database_is_reachable() -> bool:
    if not settings.database_url:
        return False
    try:
        with psycopg.connect(settings.database_url, connect_timeout=3) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                row = cursor.fetchone()
                return row == (1,)
    except (OperationalError, psycopg.Error):
        return False
