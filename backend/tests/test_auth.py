from types import SimpleNamespace
from unittest.mock import MagicMock

import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app import auth
from app.config import Settings


def _credentials(token="signed-token"):
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def test_auth_fails_closed_without_provider_configuration(monkeypatch):
    monkeypatch.setattr(auth, "settings", Settings())
    with pytest.raises(HTTPException) as error:
        auth.require_authenticated_user(_credentials())
    assert error.value.status_code == 503


def test_auth_rejects_missing_bearer_token(monkeypatch):
    monkeypatch.setattr(auth, "settings", Settings(
        auth_jwks_url="https://issuer.example/jwks",
        auth_issuer="https://issuer.example/",
        auth_audience="jayakumar-bill",
    ))
    with pytest.raises(HTTPException) as error:
        auth.require_authenticated_user(None)
    assert error.value.status_code == 401


def test_auth_verifies_signature_issuer_audience_and_required_claims(monkeypatch):
    config = Settings(
        auth_jwks_url="https://issuer.example/jwks",
        auth_issuer="https://issuer.example/",
        auth_audience="jayakumar-bill",
    )
    monkeypatch.setattr(auth, "settings", config)
    key = object()
    jwks = MagicMock()
    jwks.get_signing_key_from_jwt.return_value = SimpleNamespace(key=key)
    auth._jwks_clients.clear()
    monkeypatch.setattr(auth, "PyJWKClient", MagicMock(return_value=jwks))
    claims = {
        "sub": "user-123",
        "iss": config.auth_issuer,
        "aud": config.auth_audience,
        "iat": 100,
        "exp": 200,
    }
    decode = MagicMock(return_value=claims)
    monkeypatch.setattr(auth.jwt, "decode", decode)

    result = auth.require_authenticated_user(_credentials())
    assert result["sub"] == "user-123"
    decode.assert_called_once()
    assert decode.call_args.kwargs["algorithms"] == ["RS256"]
    assert decode.call_args.kwargs["issuer"] == config.auth_issuer
    assert decode.call_args.kwargs["audience"] == config.auth_audience


def test_auth_rejects_invalid_token(monkeypatch):
    monkeypatch.setattr(auth, "settings", Settings(
        auth_jwks_url="https://issuer.example/jwks",
        auth_issuer="https://issuer.example/",
        auth_audience="jayakumar-bill",
    ))
    jwks = MagicMock()
    jwks.get_signing_key_from_jwt.return_value = SimpleNamespace(key=object())
    auth._jwks_clients.clear()
    monkeypatch.setattr(auth, "PyJWKClient", MagicMock(return_value=jwks))
    monkeypatch.setattr(auth.jwt, "decode", MagicMock(side_effect=jwt.InvalidTokenError("bad token")))

    with pytest.raises(HTTPException) as error:
        auth.require_authenticated_user(_credentials())
    assert error.value.status_code == 401
