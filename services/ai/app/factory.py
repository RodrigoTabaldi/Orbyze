"""Fábrica testável da aplicação FastAPI da Orbyze."""

from __future__ import annotations

import hmac
import time
from collections.abc import Mapping

from fastapi import FastAPI, Header, HTTPException

from app.config import AiSettings, load_ai_settings
from app.feed_transport import router as feeds_router
from app.schemas import (
    HealthLiveResponse,
    HealthReadyResponse,
    InternalEmbeddingsRequest,
    InternalEmbeddingsResponse,
    InternalTutorHintRequest,
    InternalTutorHintResponse,
)
from app.tutor import (
    DeterministicSimulatedProvider,
    DisabledTutorProvider,
    TutorProviderAdapter,
    TutorProviderUnavailableError,
    build_safe_prompt_context,
    validate_grounded_citations,
)


def _verify_internal_secret(provided: str | None, expected: str) -> None:
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail={"code": "UNAUTHORIZED_INTERNAL_CALL"})


def create_app(
    settings: AiSettings | None = None,
    raw_env: Mapping[str, str] | None = None,
    tutor_provider: TutorProviderAdapter | None = None,
) -> FastAPI:
    """Cria a instância FastAPI validando a configuração no início sem exigir chaves externas."""
    resolved_settings = settings if settings is not None else load_ai_settings(raw_env)
    provider: TutorProviderAdapter = (
        tutor_provider
        if tutor_provider is not None
        else (
            DeterministicSimulatedProvider()
            if resolved_settings.AI_PROVIDER_ENABLED
            else DisabledTutorProvider()
        )
    )

    application = FastAPI(
        title="Orbyze AI Service",
        version="0.3.0",
        docs_url="/docs",
        redoc_url=None,
    )
    application.state.settings = resolved_settings
    application.include_router(feeds_router)
    application.state.tutor_provider = provider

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

    @application.post(
        "/internal/v1/tutor/hints",
        response_model=InternalTutorHintResponse,
        status_code=200,
    )
    def internal_tutor_hints(
        payload: InternalTutorHintRequest,
        x_orbyze_internal_secret: str | None = Header(default=None),
    ) -> InternalTutorHintResponse:
        _verify_internal_secret(x_orbyze_internal_secret, resolved_settings.AI_INTERNAL_SECRET)
        started = time.perf_counter()

        if not resolved_settings.AI_PROVIDER_ENABLED and tutor_provider is None:
            return InternalTutorHintResponse(
                status="fallback",
                reason="provider_disabled",
                hint=None,
                citations=[],
                estimatedCostCents=0,
                latencyMs=round((time.perf_counter() - started) * 1000.0, 2),
            )

        if not payload.chunks:
            return InternalTutorHintResponse(
                status="fallback",
                reason="insufficient_evidence",
                hint=None,
                citations=[],
                estimatedCostCents=0,
                latencyMs=round((time.perf_counter() - started) * 1000.0, 2),
            )

        # Garante que os trechos são empacotados como dados antes de acionar o adaptador.
        _ = build_safe_prompt_context(payload.chunks)

        try:
            output = provider.generate_hint(
                question=payload.question,
                exercise_prompt=payload.exercisePrompt,
                level=payload.level,
                chunks=payload.chunks[:3],
                timeout_seconds=resolved_settings.TUTOR_TIMEOUT_SECONDS,
            )
        except (TutorProviderUnavailableError, TimeoutError, RuntimeError):
            return InternalTutorHintResponse(
                status="fallback",
                reason="provider_error",
                hint=None,
                citations=[],
                estimatedCostCents=0,
                latencyMs=round((time.perf_counter() - started) * 1000.0, 2),
            )

        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        if output.insufficientEvidence:
            return InternalTutorHintResponse(
                status="fallback",
                reason="insufficient_evidence",
                hint=None,
                citations=[],
                estimatedCostCents=output.estimatedCostCents,
                latencyMs=elapsed_ms,
            )

        valid, verified_citations = validate_grounded_citations(
            payload.chunks[:3], output.citations
        )
        if not valid:
            return InternalTutorHintResponse(
                status="fallback",
                reason="invalid_citation",
                hint=None,
                citations=[],
                estimatedCostCents=output.estimatedCostCents,
                latencyMs=elapsed_ms,
            )

        return InternalTutorHintResponse(
            status="grounded",
            reason=None,
            hint=output.hint,
            citations=verified_citations,
            estimatedCostCents=output.estimatedCostCents,
            latencyMs=elapsed_ms,
        )

    @application.post(
        "/internal/v1/embeddings",
        response_model=InternalEmbeddingsResponse,
        status_code=200,
    )
    def internal_embeddings(
        payload: InternalEmbeddingsRequest,
        x_orbyze_internal_secret: str | None = Header(default=None),
    ) -> InternalEmbeddingsResponse:
        _verify_internal_secret(x_orbyze_internal_secret, resolved_settings.AI_INTERNAL_SECRET)
        if not resolved_settings.AI_PROVIDER_ENABLED and tutor_provider is None:
            raise HTTPException(
                status_code=503,
                detail={"code": "EMBEDDINGS_DISABLED", "message": "Provedor de IA desativado."},
            )

        model = payload.model or resolved_settings.TUTOR_EMBEDDING_MODEL
        dimensions = payload.dimensions or resolved_settings.TUTOR_EMBEDDING_DIMENSIONS
        try:
            vectors = provider.embed_texts(
                texts=payload.texts,
                model=model,
                dimensions=dimensions,
            )
        except TutorProviderUnavailableError as err:
            raise HTTPException(
                status_code=503,
                detail={"code": "EMBEDDINGS_DISABLED", "message": str(err)},
            ) from err

        return InternalEmbeddingsResponse(model=model, dimensions=dimensions, vectors=vectors)

    return application
