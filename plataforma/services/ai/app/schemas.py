"""Esquemas Pydantic do serviço interno de IA."""

from typing import Literal

from pydantic import BaseModel, Field

from app.radar_triage import RadarAiDraftModel
from app.tutor import TutorChunkInput, TutorCitation


class HealthLiveResponse(BaseModel):
    """Resposta padrão de disponibilidade do processo."""

    status: Literal["ok"] = "ok"
    service: Literal["ai"] = "ai"


class HealthReadyResponse(BaseModel):
    """Resposta de prontidão do serviço interno de IA."""

    status: Literal["ok"] = "ok"
    service: Literal["ai"] = "ai"
    providerEnabled: bool = False


class InternalTutorHintRequest(BaseModel):
    question: str = Field(default="", max_length=500)
    exercisePrompt: str = Field(default="", max_length=1000)
    level: int = Field(default=1, ge=1, le=2)
    chunks: list[TutorChunkInput] = Field(default_factory=list, max_length=3)


class InternalTutorHintResponse(BaseModel):
    status: Literal["grounded", "fallback"]
    reason: str | None = None
    hint: str | None = None
    citations: list[TutorCitation] = Field(default_factory=list)
    estimatedCostCents: int = Field(default=0, ge=0)
    latencyMs: float = Field(default=0.0, ge=0.0)


class InternalEmbeddingsRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=32)
    model: str | None = Field(default=None, max_length=128)
    dimensions: int | None = Field(default=None, ge=1, le=4096)


class InternalEmbeddingsResponse(BaseModel):
    model: str
    dimensions: int
    vectors: list[list[float]]


class InternalRadarTriageDraftRequest(BaseModel):
    itemId: str = Field(min_length=1, max_length=128)
    title: str = Field(min_length=1, max_length=500)
    excerpt: str = Field(default="", max_length=4000)
    sourceName: str = Field(min_length=1, max_length=200)
    canonicalUrl: str = Field(min_length=8, max_length=2048)
    allowedSourceUrls: list[str] = Field(min_length=1, max_length=10)
    classifiedTopic: str = Field(default="ia-geral", max_length=80)
    metadataSufficiency: Literal["SUFFICIENT", "METADATA_ONLY", "INSUFFICIENT"] = "SUFFICIENT"
    maxCostCents: int = Field(default=5, ge=0, le=100)


class InternalRadarTriageDraftResponse(BaseModel):
    status: Literal["generated", "fallback"]
    reason: str | None = None
    draft: RadarAiDraftModel | None = None
    modelVersion: str | None = None
    promptVersion: str | None = None
    estimatedCostCents: int = Field(default=0, ge=0)
    latencyMs: float = Field(default=0.0, ge=0.0)
