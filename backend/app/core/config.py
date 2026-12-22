import hashlib

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized, validated backend configuration loaded from environment variables."""

    app_name: str = "Campus Drops API"
    app_env: str = "development"
    demo_mode: bool = True
    swiggy_mcp_enabled: bool = False

    # Stored as comma-separated string so .env never fails JSON parsing
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_jwt_audience: str = "authenticated"
    supabase_jwt_secret: str = ""
    pin_hmac_secret: str = ""

    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins")
    @classmethod
    def reject_wildcard_cors(cls, value: str) -> str:
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins:
            raise ValueError("CORS_ORIGINS must specify at least one explicit origin.")
        if "*" in origins:
            raise ValueError("Wildcard '*' is forbidden in CORS_ORIGINS.")
        return value

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_jwks_url(self) -> str:
        if not self.supabase_url:
            return ""
        return f"{self.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"

    @property
    def supabase_jwt_issuer(self) -> str:
        if not self.supabase_url:
            return ""
        return f"{self.supabase_url.rstrip('/')}/auth/v1"

    @property
    def effective_hs256_secret(self) -> str:
        """Return configured JWT secret or an isolated local-demo derived key."""
        if self.supabase_jwt_secret:
            return self.supabase_jwt_secret
        if self.demo_mode and self.app_env != "production" and self.pin_hmac_secret:
            return hashlib.sha256(f"demo-jwt:{self.pin_hmac_secret}".encode()).hexdigest()
        return ""


settings = Settings()