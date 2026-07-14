from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    APP_NAME: str = "Mepstra Inventory & BOM Management Tool"
    ENV: str = "development"

    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/mepstra_inventory"

    JWT_SECRET_KEY: str = "change-this-secret-key-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480

    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    LOW_STOCK_SCAN_INTERVAL_MINUTES: int = 15

    SUPER_ADMIN_NAME: str = "Mepstra Super Admin"
    SUPER_ADMIN_EMAIL: str = "admin@mepstra.com"
    SUPER_ADMIN_PASSWORD: str = "Mepstra@123"

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAILS_FROM_EMAIL: str = ""
    EMAILS_FROM_NAME: str = "Mepstra Inventory Tool"

    OTP_EXPIRE_MINUTES: int = 10

    GEMINI_API_KEY: str = ""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
