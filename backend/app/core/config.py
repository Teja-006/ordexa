from functools import lru_cache
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    mongodb_uri: SecretStr
    mongodb_db: str = "sri_vrindavan"
    app_env: str = "development"
    jwt_secret: SecretStr = Field(min_length=32)
    jwt_expire_days: int = 30

@lru_cache
def get_settings() -> Settings:
    return Settings()
