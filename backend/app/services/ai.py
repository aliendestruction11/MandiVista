"""AI / Market Intelligence engine boundary.

The user will supply their own OpenAI / Anthropic / Gemini key at the AI stage.
Until then `AI_PROVIDER=none` and every call returns an explicit "unavailable"
result — the app must NEVER fabricate prices, arrivals or forecasts (PRD §78).
"""

import logging
from abc import ABC, abstractmethod
from typing import Any

from app.core.config import settings

logger = logging.getLogger(__name__)


class AiProvider(ABC):
    name: str

    @abstractmethod
    async def generate_market_brief(self, commodities: list[dict[str, Any]]) -> dict[str, Any]:
        ...

    @abstractmethod
    async def analyse_commodity(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        ...

    @abstractmethod
    async def extract_market_report(self, payload: dict[str, Any]) -> dict[str, Any]:
        """OCR / PDF / text -> normalized market observations (PRD §45)."""


class UnavailableAiProvider(AiProvider):
    """No key configured. Returns honest 'unavailable' payloads instead of guesses."""

    name = "none"
    _reason = "AI provider not configured"

    async def generate_market_brief(self, commodities: list[dict[str, Any]]) -> dict[str, Any]:
        return {"available": False, "reason": self._reason}

    async def analyse_commodity(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        return {
            "available": False,
            "reason": self._reason,
            "forecast_direction": "unavailable",
            "forecast_message": "Forecast unavailable — Insufficient data",
        }

    async def extract_market_report(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {"available": False, "reason": self._reason, "observations": []}


_PROVIDERS: dict[str, type[AiProvider]] = {"none": UnavailableAiProvider}


def get_ai_provider() -> AiProvider:
    provider_cls = _PROVIDERS.get(settings.AI_PROVIDER, UnavailableAiProvider)
    return provider_cls()
