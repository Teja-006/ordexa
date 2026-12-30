import re
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CustomerIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)
    phone: str = ""  # optional and not unique
    email: str = Field("", max_length=254)
    address: str = Field("", max_length=500)
    location: str = Field("", max_length=100)
    notes: str = Field("", max_length=1000)

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        v = re.sub(r"[\s\-()]", "", v)
        if v and not re.fullmatch(r"\+?\d{7,15}", v):
            raise ValueError("Enter 7 to 15 digits")
        return v

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        v = v.strip()
        if v and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", v):
            raise ValueError("Enter a valid email address")
        return v.lower()
