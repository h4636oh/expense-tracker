from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql://user:password@localhost/expense_tracker"
    
    # JWT
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # Country/Currency (for auto-creating company)
    DEFAULT_COUNTRY: str = "US"
    DEFAULT_CURRENCY: str = "USD"
    
    class Config:
        env_file = ".env"


settings = Settings()

