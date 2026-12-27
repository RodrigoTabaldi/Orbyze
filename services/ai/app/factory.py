"""Fábrica testável da aplicação FastAPI da Orbyze."""

from __future__ import annotations

from collections.abc import Mapping

from fastapi import FastAPI

from app.config import AiSettings, load_ai_settings
from app.schemas import HealthLiveResponse, HealthReadyResponse


def create_app(
    settings: AiSettings | None = None,
    raw_env: Mapping[str, str] | None = None,
) -> FastAPI:
    """Cria a instância FastAPI validando a configuração no início sem exigir chaves externas."""
    resolved_settings = settings if settings is not None else load_ai_settings(raw_env)

    application = FastAPI(
        title="Orbyze AI Service",
        version="0.2.0",
        docs_url="/docs",
        redoc_url=None,
    )
    application.state.settings = resolved_settings

    @application.get("/health/live", response_model=HealthLiveResponse, status_code=200)
    def health_live() -> HealthLiveResponse:
        return HealthLiveResponse(status="ok", service="ai")

    @application.get("/health/ready", response_model=HealthReadyResponse, status_code=200)
    def health_ready() -> HealthReadyResponse:
        return HealthReadyResponse(
            status="ok",
            service="ai",
            providerEnabled=resolved_settings.AI_PROVIDER_ENABLED,
        )

    return application
