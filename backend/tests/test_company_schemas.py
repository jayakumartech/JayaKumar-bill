import pytest
from pydantic import ValidationError

from app.schemas.company import CompanyRegistrationInput


def test_company_registration_accepts_optional_gstin_and_default_branch_code():
    payload = CompanyRegistrationInput(
        company_name="Sri Devi Metals & Furniture",
        first_branch_name="Main Branch",
    )
    assert payload.gstin is None
    assert payload.first_branch_code == "MAIN"


def test_company_registration_normalizes_gstin_and_branch_code():
    payload = CompanyRegistrationInput(
        company_name="Example Traders",
        gstin="33ABCDE1234F1Z5",
        first_branch_name="Kallakurichi",
        first_branch_code="klc",
    )
    assert payload.gstin == "33ABCDE1234F1Z5"
    assert payload.first_branch_code == "KLC"


@pytest.mark.parametrize("value", ["123", "33ABCDE1234F1Z", "33ABCDE1234F1Y0", "not-a-gstin"])
def test_company_registration_rejects_malformed_gstin(value):
    with pytest.raises(ValidationError):
        CompanyRegistrationInput(
            company_name="Example Traders",
            gstin=value,
            first_branch_name="Main",
        )


@pytest.mark.parametrize("field", ["company_name", "first_branch_name", "first_branch_code"])
def test_company_registration_rejects_blank_required_values(field):
    values = {
        "company_name": "Example Traders",
        "first_branch_name": "Main",
        "first_branch_code": "MAIN",
    }
    values[field] = "   "
    with pytest.raises(ValidationError):
        CompanyRegistrationInput(**values)


def test_company_registration_rejects_unknown_fields():
    with pytest.raises(ValidationError):
        CompanyRegistrationInput(
            company_name="Example Traders",
            first_branch_name="Main",
            is_owner=True,
        )
