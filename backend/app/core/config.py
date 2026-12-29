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

    # Cloudinary image uploads for Instagram Studio
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: SecretStr = SecretStr("")

    studio_media_base_url: str = ""

    resend_api_key: SecretStr = SecretStr("")
    email_from: str = "onboarding@resend.dev"
    app_public_url: str = "https://ordexa-xpkd.onrender.com"

    password_reset_expire_minutes: int = Field(default=30, ge=5, le=120)
    email_verify_expire_hours: int = Field(default=24, ge=1, le=72)


@lru_cache
def get_settings() -> Settings:
    return Settings()
