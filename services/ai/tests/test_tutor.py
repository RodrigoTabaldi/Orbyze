"""Testes do tutor com fontes, validação de citações e falha externa (Etapa 17)."""

from __future__ import annotations

from collections.abc import Sequence

from fastapi.testclient import TestClient

from app.config import AiSettings
from app.factory import create_app
from app.tutor import TutorChunkInput, TutorCitation, TutorProviderOutput


class FakeProviderGrounded:
    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        del question, exercise_prompt, level, timeout_seconds
        return TutorProviderOutput(
            hint="Verifique quem aparece na frase sobre sexta-feira.",
            citations=[
                TutorCitation(
                    chunkId=chunks[0].chunkId,
                    quotedText="Na sexta, Caio revisa o orçamento.",
                )
            ],
            estimatedCostCents=1,
        )

    def embed_texts(
        self, *, texts: Sequence[str], model: str, dimensions: int
    ) -> list[list[float]]:
        del model
        return [[0.5] * dimensions for _ in texts]


class FakeProviderNonexistentCitation:
    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        del question, exercise_prompt, level, chunks, timeout_seconds
        return TutorProviderOutput(
            hint="Citação de outra aula.",
            citations=[
                TutorCitation(
                    chunkId="chk_outra_aula_999",
                    quotedText="Texto de outra aula.",
                )
            ],
            estimatedCostCents=1,
        )

    def embed_texts(
        self, *, texts: Sequence[str], model: str, dimensions: int
    ) -> list[list[float]]:
        del model
        return [[0.1] * dimensions for _ in texts]


class FakeProviderInventedQuote:
    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        del question, exercise_prompt, level, timeout_seconds
        return TutorProviderOutput(
            hint="Trecho inventado.",
            citations=[
                TutorCitation(
                    chunkId=chunks[0].chunkId,
                    quotedText="Bia entrega a proposta na segunda-feira sem falta.",
                )
            ],
            estimatedCostCents=1,
        )

    def embed_texts(
        self, *, texts: Sequence[str], model: str, dimensions: int
    ) -> list[list[float]]:
        del model
        return [[0.1] * dimensions for _ in texts]


class FakeProviderExternalFailure:
    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        del question, exercise_prompt, level, chunks, timeout_seconds
        raise TimeoutError("Tempo limite atingido no provedor externo")

    def embed_texts(
        self, *, texts: Sequence[str], model: str, dimensions: int
    ) -> list[list[float]]:
        del texts, model, dimensions
        raise RuntimeError("Falha externa")


SAMPLE_CHUNKS = [
    {
        "chunkId": "chk_trabalho_1",
        "lessonId": "les_trabalho_04_orientado",
        "revisionId": "rev_gui_01_v1",
        "anchor": "ata-bia-caio",
        "text": "Bia prepara a proposta. Na sexta, Caio revisa o orçamento.",
    }
]


def _make_settings(*, enabled: bool = True) -> AiSettings:
    return AiSettings(
        AI_PROVIDER_ENABLED=enabled,
        AI_PROVIDER_API_KEY="sk-fake-test-key" if enabled else None,
        AI_INTERNAL_SECRET="orbyze_dev_internal_ai_secret",
    )


def test_grounded_hint_with_valid_citation() -> None:
    app = create_app(settings=_make_settings(enabled=True), tutor_provider=FakeProviderGrounded())
    client = TestClient(app)

    res = client.post(
        "/internal/v1/tutor/hints",
        headers={"x-orbyze-internal-secret": "orbyze_dev_internal_ai_secret"},
        json={
            "question": "Qual o prazo de Bia?",
            "exercisePrompt": "Qual o prazo da proposta de Bia?",
            "level": 1,
            "chunks": SAMPLE_CHUNKS,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "grounded"
    assert len(body["citations"]) == 1
    assert body["citations"][0]["chunkId"] == "chk_trabalho_1"


def test_nonexistent_citation_and_invented_quote_trigger_fallback() -> None:
    headers = {"x-orbyze-internal-secret": "orbyze_dev_internal_ai_secret"}
    payload = {
        "question": "Quem revisa?",
        "exercisePrompt": "Prazo",
        "level": 1,
        "chunks": SAMPLE_CHUNKS,
    }

    app1 = create_app(
        settings=_make_settings(enabled=True),
        tutor_provider=FakeProviderNonexistentCitation(),
    )
    res1 = TestClient(app1).post("/internal/v1/tutor/hints", headers=headers, json=payload)
    assert res1.status_code == 200
    assert res1.json()["status"] == "fallback"
    assert res1.json()["reason"] == "invalid_citation"

    app2 = create_app(
        settings=_make_settings(enabled=True),
        tutor_provider=FakeProviderInventedQuote(),
    )
    res2 = TestClient(app2).post("/internal/v1/tutor/hints", headers=headers, json=payload)
    assert res2.status_code == 200
    assert res2.json()["status"] == "fallback"
    assert res2.json()["reason"] == "invalid_citation"


def test_external_failure_and_withdrawn_document_trigger_fallback() -> None:
    headers = {"x-orbyze-internal-secret": "orbyze_dev_internal_ai_secret"}

    app_fail = create_app(
        settings=_make_settings(enabled=True),
        tutor_provider=FakeProviderExternalFailure(),
    )
    res_fail = TestClient(app_fail).post(
        "/internal/v1/tutor/hints",
        headers=headers,
        json={"question": "Ajuda?", "exercisePrompt": "Teste", "level": 1, "chunks": SAMPLE_CHUNKS},
    )
    assert res_fail.status_code == 200
    assert res_fail.json()["status"] == "fallback"
    assert res_fail.json()["reason"] == "provider_error"

    # Documento retirado / sem trechos disponíveis
    res_empty = TestClient(app_fail).post(
        "/internal/v1/tutor/hints",
        headers=headers,
        json={"question": "Ajuda?", "exercisePrompt": "Teste", "level": 1, "chunks": []},
    )
    assert res_empty.status_code == 200
    assert res_empty.json()["status"] == "fallback"
    assert res_empty.json()["reason"] == "insufficient_evidence"


def test_embeddings_disabled_by_default_and_enabled_when_configured() -> None:
    headers = {"x-orbyze-internal-secret": "orbyze_dev_internal_ai_secret"}
    app_disabled = create_app(settings=_make_settings(enabled=False))
    res_disabled = TestClient(app_disabled).post(
        "/internal/v1/embeddings",
        headers=headers,
        json={"texts": ["Trecho de aula"]},
    )
    assert res_disabled.status_code == 503

    app_enabled = create_app(
        settings=_make_settings(enabled=True),
        tutor_provider=FakeProviderGrounded(),
    )
    res_enabled = TestClient(app_enabled).post(
        "/internal/v1/embeddings",
        headers=headers,
        json={"texts": ["Trecho de aula"], "model": "test-emb-v1", "dimensions": 4},
    )
    assert res_enabled.status_code == 200
    assert res_enabled.json()["dimensions"] == 4
    assert len(res_enabled.json()["vectors"][0]) == 4
