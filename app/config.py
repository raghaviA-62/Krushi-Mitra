from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Krushi Mitra"
    secret_key: str = ""
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/krushi_mitra"
    access_token_minutes: int = 60
    admin_email: str = ""
    admin_password: str = ""
    llm_api_key: str = ""
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"
    upload_dir: str = "uploads"
    model_dir: str = "trained_models"
    agmarknet_api_key: str = ""
    agmarknet_resource_id: str = "9ef84268-d588-465a-a308-a864a43d0070"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
