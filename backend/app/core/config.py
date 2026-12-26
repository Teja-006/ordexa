from functools import lru_cache
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    mongodb_uri: SecretStr
    mongodb_db: str = "sri_vrindavan"
    app_env: str = "development"
    jwt_secret: SecretStr = Field(min_length=32)
    jwt_expire_days: int = Field(default=30, ge=1, le=90)
    shop_name: str = "Sri Vrindavan"
    shop_address: str = ""
    shop_phone: str = ""
    shop_phone_secondary: str = ""
    shop_gstin: str = ""
    cron_secret: SecretStr = SecretStr("")
    min_app_version: str = "1.0.0"
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-2.5-flash"
    instagram_app_id: str = ""
    instagram_app_secret: SecretStr = SecretStr("")
    instagram_access_token: SecretStr = SecretStr("")
    instagram_user_id: str = ""
    instagram_graph_version: str = "v22.0"
    instagram_redirect_uri: str = ""
    studio_media_base_url: str = ""

@lru_cache
def get_settings() -> Settings:
    return Settings()
