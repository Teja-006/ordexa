from functools import lru_cache
from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    mongodb_uri: SecretStr
    mongodb_db: str = "sri_vrindavan"
    app_env: str = "development"
    jwt_secret: SecretStr = Field(min_length=32)
    jwt_expire_days: int = 30
    shop_name: str = "Sri Vrindavan"
    shop_address: str = ""
    shop_phone: str = ""
    shop_gstin: str = ""
    cron_secret: SecretStr = SecretStr("")
    min_app_version: str = "1.0.0"
    vision_api_key: SecretStr = Field(SecretStr(""), validation_alias=AliasChoices("GOOGLE_CLOUD_VISION_API_KEY", "VISION_API_KEY"))
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-flash-latest"

@lru_cache
def get_settings() -> Settings:
    return Settings()
