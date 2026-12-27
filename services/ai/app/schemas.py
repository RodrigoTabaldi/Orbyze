"""Esquemas Pydantic do serviço interno de IA."""

from typing import Literal

from pydantic import BaseModel


class HealthLiveResponse(BaseModel):
    """Resposta padrão de disponibilidade do processo."""

    status: Literal["ok"] = "ok"
    service: Literal["ai"] = "ai"


class HealthReadyResponse(BaseModel):
    """Resposta de prontidão do serviço interno de IA."""

    status: Literal["ok"] = "ok"
    service: Literal["ai"] = "ai"
    providerEnabled: bool = False
