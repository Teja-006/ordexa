
from typing import Literal

from pydantic import BaseModel, Field


Role = Literal["owner", "family", "staff", "developer"]


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    username: str
    display_name: str
    role: Role
    is_active: bool
