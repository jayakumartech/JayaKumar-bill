import pytest

from app.member_invitations import normalize_email


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("Staff@Example.com", "staff@example.com"),
        ("  BILLING.Team@Example.COM  ", "billing.team@example.com"),
        ("user+branch@example.co.in", "user+branch@example.co.in"),
    ],
)
def test_normalize_email_trims_and_casefolds(value, expected):
    assert normalize_email(value) == expected


@pytest.mark.parametrize(
    "value",
    [
        "",
        "   ",
        "missing-at.example.com",
        "two@@example.com",
        "@example.com",
        "staff@",
        "staff@example",
        ".staff@example.com",
        "staff@example.com.",
        "staff @example.com",
        "a" * 321 + "@example.com",
    ],
)
def test_normalize_email_rejects_invalid_addresses(value):
    with pytest.raises(ValueError, match="valid_email_required"):
        normalize_email(value)
