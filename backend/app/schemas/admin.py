from typing import Literal

from pydantic import BaseModel, EmailStr, Field, model_validator


Role = Literal["owner", "family", "staff", "developer"]
EditableRole = Literal["family", "staff", "developer"]


class UserCreate(BaseModel):
    username: str = Field(
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_.-]+$"
    )
    display_name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: EditableRole = "staff"
    view_financial_reports: bool = False

    @model_validator(mode="after")
    def validate_family_permission(self):
        if self.role != "family" and self.view_financial_reports:
            raise ValueError(
                "Financial report access is available only to Family accounts"
            )
        return self


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)
    email: EmailStr | None = None
    is_active: bool | None = None
    role: EditableRole | None = None
    view_financial_reports: bool | None = None