from types import SimpleNamespace
from unittest.mock import MagicMock

from app import database


def test_database_probe_fails_without_database_url(monkeypatch):
    monkeypatch.setattr(database, "settings", SimpleNamespace(database_url=""))
    assert database.database_is_reachable() is False


def test_database_probe_runs_select_one(monkeypatch):
    cursor = MagicMock()
    cursor.fetchone.return_value = (1,)
    connection = MagicMock()
    connection.cursor.return_value.__enter__.return_value = cursor
    connection_context = MagicMock()
    connection_context.__enter__.return_value = connection
    connect = MagicMock(return_value=connection_context)
    monkeypatch.setattr(database, "settings", SimpleNamespace(database_url="postgresql://test"))
    monkeypatch.setattr(database.psycopg, "connect", connect)

    assert database.database_is_reachable() is True
    connect.assert_called_once_with("postgresql://test", connect_timeout=3)
    cursor.execute.assert_called_once_with("SELECT 1")


def test_database_probe_fails_closed_on_connection_error(monkeypatch):
    monkeypatch.setattr(database, "settings", SimpleNamespace(database_url="postgresql://test"))
    monkeypatch.setattr(database.psycopg, "connect", MagicMock(side_effect=database.psycopg.OperationalError("offline")))
    assert database.database_is_reachable() is False


def test_database_probe_fails_closed_on_unexpected_result(monkeypatch):
    cursor = MagicMock()
    cursor.fetchone.return_value = (2,)
    connection = MagicMock()
    connection.cursor.return_value.__enter__.return_value = cursor
    connection_context = MagicMock()
    connection_context.__enter__.return_value = connection
    monkeypatch.setattr(database, "settings", SimpleNamespace(database_url="postgresql://test"))
    monkeypatch.setattr(database.psycopg, "connect", MagicMock(return_value=connection_context))
    assert database.database_is_reachable() is False
