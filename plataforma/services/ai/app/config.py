"""Configuração validada com Pydantic para o serviço interno de IA.

O serviço FastAPI não recebe nem exige credenciais do banco de dados.
"""

from __future__ import annotations

import os
from collections.abc import Mapping

from pydantic import BaseModel, Field, ValidationError, model_validator


class AiConfigError(RuntimeError):
    """Erro de configuração que cita apenas os nomes das variáveis inválidas."""

    def __init__(self, invalid_keys: list[str]) -> None:
        self.invalid_keys = invalid_keys
        joined = ", ".join(invalid_keys)
        super().__init__(
            f"Configuração inválida ou ausente no serviço ai: {joined}. "
            "Consulte .env.example (nenhum valor é exposto)."
        )


class AiSettings(BaseModel):
    """Variáveis permitidas ao processo FastAPI (sem credenciais de banco)."""

    AI_HOST: str = Field(default="127.0.0.1", min_length=1)
    AI_PORT: int = Field(default=8000, ge=1, le=65535)
    AI_PROVIDER_ENABLED: bool = Field(default=False)
    AI_PROVIDER_API_KEY: str | None = Field(default=None)
    FEED_SERVICE_TOKEN: str | None = Field(default=None, min_length=32)
    AI_INTERNAL_SECRET: str = Field(default="orbyze_dev_internal_ai_secret", min_length=8)
    TUTOR_TIMEOUT_SECONDS: float = Field(default=8.0, ge=0.5, le=30.0)
    TUTOR_EMBEDDING_MODEL: str = Field(default="local-chunk-v1", min_length=1)
    TUTOR_EMBEDDING_DIMENSIONS: int = Field(default=8, ge=1, le=4096)

    @model_validator(mode="after")
    def validate_provider_key(self) -> AiSettings:
        if self.AI_PROVIDER_ENABLED and not (
            self.AI_PROVIDER_API_KEY and self.AI_PROVIDER_API_KEY.strip()
        ):
            raise ValueError("AI_PROVIDER_API_KEY")
        return self


def load_ai_settings(raw_env: Mapping[str, str] | None = None) -> AiSettings:
    """Carrega e valida a configuração do serviço FastAPI sem expor valores em erro."""
    source = os.environ if raw_env is None else raw_env
    payload: dict[str, str] = {}

    for key in (
        "AI_HOST",
        "AI_PORT",
        "AI_PROVIDER_ENABLED",
        "AI_PROVIDER_API_KEY",
        "FEED_SERVICE_TOKEN",
        "AI_INTERNAL_SECRET",
        "TUTOR_TIMEOUT_SECONDS",
        "TUTOR_EMBEDDING_MODEL",
        "TUTOR_EMBEDDING_DIMENSIONS",
    ):
        raw_value = source.get(key)
        if raw_value is not None and raw_value.strip() != "":
            payload[key] = raw_value.strip()

    try:
        return AiSettings.model_validate(payload)
    except ValidationError as exc:
        keys: list[str] = []
        for err in exc.errors():
            loc = err.get("loc", ())
            if loc:
                name = str(loc[0])
            else:
                msg = str(err.get("msg", ""))
                name = "AI_PROVIDER_API_KEY" if "AI_PROVIDER_API_KEY" in msg else "AI_CONFIG"
            if name not in keys:
                keys.append(name)
        raise AiConfigError(keys) from None
