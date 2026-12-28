"""Adaptador configurável de tutor e embeddings para o serviço interno de IA.

Trata trechos recuperados estritamente como dados e valida todas as citações
contra o conjunto recebido antes de retornar resposta fundamentada.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections.abc import Sequence
from typing import Protocol

from pydantic import BaseModel, Field


class TutorChunkInput(BaseModel):
    chunkId: str = Field(min_length=1, max_length=128)
    lessonId: str = Field(min_length=1, max_length=128)
    revisionId: str = Field(min_length=1, max_length=128)
    anchor: str = Field(min_length=1, max_length=128)
    text: str = Field(min_length=1, max_length=4000)


class TutorCitation(BaseModel):
    chunkId: str = Field(min_length=1, max_length=128)
    quotedText: str = Field(min_length=1, max_length=1000)


class TutorProviderOutput(BaseModel):
    hint: str = Field(min_length=1, max_length=1000)
    citations: list[TutorCitation] = Field(default_factory=list)
    insufficientEvidence: bool = False
    estimatedCostCents: int = Field(default=1, ge=0)


class TutorProviderAdapter(Protocol):
    """Contrato substituível para geração de pistas e embeddings."""

    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput: ...

    def embed_texts(
        self,
        *,
        texts: Sequence[str],
        model: str,
        dimensions: int,
    ) -> list[list[float]]: ...


class TutorProviderUnavailableError(RuntimeError):
    """Erro disparado quando o provedor externo está desabilitado ou falha."""


class DisabledTutorProvider:
    """Implementação padrão quando AI_PROVIDER_ENABLED=false."""

    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        raise TutorProviderUnavailableError("Provedor externo de IA desabilitado.")

    def embed_texts(
        self,
        *,
        texts: Sequence[str],
        model: str,
        dimensions: int,
    ) -> list[list[float]]:
        raise TutorProviderUnavailableError("Geração de embeddings desabilitada.")


class DeterministicSimulatedProvider:
    """Adaptador configurável para testes ou execução com provedor habilitado sem rede."""

    def generate_hint(
        self,
        *,
        question: str,
        exercise_prompt: str,
        level: int,
        chunks: Sequence[TutorChunkInput],
        timeout_seconds: float,
    ) -> TutorProviderOutput:
        del timeout_seconds
        if not chunks:
            return TutorProviderOutput(
                hint="Não há trechos publicados suficientes para fundamentar a resposta.",
                citations=[],
                insufficientEvidence=True,
                estimatedCostCents=1,
            )

        best = chunks[0]
        first_sentence = best.text.split(".")[0].strip() or best.text[:160]
        if level >= 2:
            hint = (
                "Observe o trecho citado e verifique quem ou qual dado sustenta: "
                f"{exercise_prompt[:120]}"
            )
        else:
            hint = f"Confira a evidência no trecho citado ({best.anchor}): {first_sentence}"
        if question.strip():
            hint = f"Sobre sua dúvida, consulte o trecho citado em {best.anchor}: {first_sentence}"

        return TutorProviderOutput(
            hint=hint,
            citations=[TutorCitation(chunkId=best.chunkId, quotedText=first_sentence)],
            insufficientEvidence=False,
            estimatedCostCents=1,
        )

    def embed_texts(
        self,
        *,
        texts: Sequence[str],
        model: str,
        dimensions: int,
    ) -> list[list[float]]:
        vectors: list[list[float]] = []
        for text in texts:
            digest = hashlib.sha256(f"{model}:{text}".encode()).digest()
            raw = [
                round(((digest[i % len(digest)] / 255.0) * 2.0) - 1.0, 6) for i in range(dimensions)
            ]
            norm = math.sqrt(sum(v * v for v in raw)) or 1.0
            vectors.append([round(v / norm, 6) for v in raw])
        return vectors


def _normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower())


def build_safe_prompt_context(chunks: Sequence[TutorChunkInput]) -> str:
    """Envolve trechos recuperados em blocos de dados para evitar injeção de instrução."""
    blocks = []
    for chunk in chunks[:3]:
        blocks.append(
            f'<context_data chunk_id="{chunk.chunkId}" '
            f'lesson_id="{chunk.lessonId}" anchor="{chunk.anchor}">\n'
            f"{chunk.text}\n"
            "</context_data>"
        )
    return "\n".join(blocks)


def validate_grounded_citations(
    chunks: Sequence[TutorChunkInput],
    citations: Sequence[TutorCitation],
) -> tuple[bool, list[TutorCitation]]:
    """Garante que toda citação referencia um chunk enviado e contém trecho literal existente."""
    if not citations:
        return False, []

    by_id = {c.chunkId: c for c in chunks}
    verified: list[TutorCitation] = []
    for citation in citations:
        target = by_id.get(citation.chunkId)
        if target is None:
            return False, []
        normalized_chunk = _normalize_whitespace(target.text)
        normalized_quote = _normalize_whitespace(citation.quotedText)
        if not normalized_quote or normalized_quote not in normalized_chunk:
            return False, []
        verified.append(citation)

    return True, verified
