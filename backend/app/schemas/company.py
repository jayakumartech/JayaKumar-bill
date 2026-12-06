"""Validated company onboarding payloads.

These models define an input contract only. They do not create companies,
memberships, owners, or branches; those require a trusted transactional
repository and server-side identity/approval flow.
"""
import re
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator


CompanyName = Annotated[str, Field(min_length=1, max_length=160)]
BranchName = Annotated[str, Field(min_length=1, max_length=160)]
BranchCode = Annotated[str, Field(min_length=1, max_length=40)]


class CompanyRegistrationInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    company_name: CompanyName
    gstin: str | None = Field(default=None, min_length=15, max_length=15)
    first_branch_name: BranchName
    first_branch_code: BranchCode = "MAIN"

    @field_validator("company_name", "first_branch_name", "first_branch_code")
    @classmethod
    def reject_blank_values(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("value_must_not_be_blank")
        return value

    @field_validator("gstin")
    @classmethod
    def validate_gstin_shape(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        normalized = value.upper()
        if not re.fullmatch(r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]", normalized):
            raise ValueError("invalid_gstin_format")
        return normalized

    @field_validator("first_branch_code")
    @classmethod
    def normalize_branch_code(cls, value: str) -> str:
        return value.upper()
