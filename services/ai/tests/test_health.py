"""Testes de saúde e validação de configuração do serviço FastAPI."""

import pytest
from fastapi.testclient import TestClient

from app.config import AiConfigError, load_ai_settings
from app.factory import create_app


def test_health_live_returns_200_with_service_and_status() -> None:
    app = create_app(raw_env={})
    client = TestClient(app)

    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "ai"}


def test_health_ready_defaults_provider_disabled_without_db_credentials() -> None:
    app = create_app(raw_env={})
    client = TestClient(app)

    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "ai", "providerEnabled": False}


def test_invalid_port_reports_only_variable_name_without_exposing_value() -> None:
    secret_bad_value = "valor-secreto-invalido-999999"
    with pytest.raises(AiConfigError) as exc_info:
        load_ai_settings({"AI_PORT": secret_bad_value})

    assert "AI_PORT" in exc_info.value.invalid_keys
    assert "AI_PORT" in str(exc_info.value)
    assert secret_bad_value not in str(exc_info.value)


def test_provider_enabled_requires_api_key_without_exposing_values() -> None:
    with pytest.raises(AiConfigError) as exc_info:
        load_ai_settings({"AI_PROVIDER_ENABLED": "true"})

    assert "AI_PROVIDER_API_KEY" in exc_info.value.invalid_keys


def test_enabled_provider_never_falls_back_to_simulated_provider() -> None:
    with pytest.raises(RuntimeError, match="sem adaptador implementado"):
        create_app(raw_env={"AI_PROVIDER_ENABLED": "true", "AI_PROVIDER_API_KEY": "test-key"})
