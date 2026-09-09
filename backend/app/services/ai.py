"""AI / Market Intelligence engine boundary.

The provider is whatever a super admin has tested and activated in
Admin → Integrations (OpenAI, Anthropic or Gemini, with their own key). Until
one is active every call returns an explicit "unavailable" result — the app must
NEVER fabricate prices, arrivals or forecasts (PRD §78).
"""

import json
import logging
from abc import ABC, abstractmethod
from typing import Any, Optional

import httpx

from app.core.db import get_db
from app.services.integrations import AI_DEFAULT_MODELS, get_active_config

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are a commodity market analyst writing for Indian mandi traders. "
    "Use ONLY the figures given to you. Never invent a price, arrival volume, "
    "forecast target or date. If the data does not support a claim, say so. "
    "Reply in 3 short sentences of plain English, no preamble, no markdown."
)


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


class LlmAiProvider(AiProvider):
    """Shared behaviour for the three hosted LLMs an admin can activate."""

    def __init__(self, config: dict[str, Any]):
        self.name = config["provider"]
        self._api_key = config["api_key"]
        self._model = (config.get("model") or "").strip() or AI_DEFAULT_MODELS[self.name]

    async def _complete(self, prompt: str) -> Optional[str]:
        try:
            if self.name == "openai":
                return await self._openai(prompt)
            if self.name == "anthropic":
                return await self._anthropic(prompt)
            return await self._gemini(prompt)
        except (httpx.HTTPError, KeyError, ValueError) as error:
            logger.error("[AI:%s] request failed: %s", self.name, error)
            return None

    async def _openai(self, prompt: str) -> Optional[str]:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={
                    "model": self._model,
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.2,
                },
            )
        if response.status_code != 200:
            logger.error("[AI:openai] %s %s", response.status_code, response.text[:200])
            return None
        return response.json()["choices"][0]["message"]["content"].strip()

    async def _anthropic(self, prompt: str) -> Optional[str]:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": self._api_key, "anthropic-version": "2023-06-01"},
                json={
                    "model": self._model,
                    "max_tokens": 400,
                    "system": SYSTEM_PROMPT,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
        if response.status_code != 200:
            logger.error("[AI:anthropic] %s %s", response.status_code, response.text[:200])
            return None
        return response.json()["content"][0]["text"].strip()

    async def _gemini(self, prompt: str) -> Optional[str]:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{self._model}:generateContent",
                params={"key": self._api_key},
                json={
                    "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.2},
                },
            )
        if response.status_code != 200:
            logger.error("[AI:gemini] %s %s", response.status_code, response.text[:200])
            return None
        return response.json()["candidates"][0]["content"]["parts"][0]["text"].strip()

    async def generate_market_brief(self, commodities: list[dict[str, Any]]) -> dict[str, Any]:
        if not commodities:
            return {"available": False, "reason": "No market data to summarise"}
        prompt = (
            "Summarise today's mandi market for a trader using only this data:\n"
            + json.dumps(commodities[:12], default=str)
        )
        text = await self._complete(prompt)
        if not text:
            return {"available": False, "reason": f"{self.name} did not return a summary"}
        return {"available": True, "provider": self.name, "model": self._model, "brief": text}

    async def analyse_commodity(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        prompt = (
            "Explain what this commodity's own numbers imply for a trader deciding whether to "
            "buy, hold or sell. Do not state a target price.\n" + json.dumps(snapshot, default=str)
        )
        text = await self._complete(prompt)
        if not text:
            return {"available": False, "reason": f"{self.name} did not return an analysis"}
        return {"available": True, "provider": self.name, "model": self._model, "commentary": text}

    async def extract_market_report(self, payload: dict[str, Any]) -> dict[str, Any]:
        # Parsing stays with the deterministic pipeline: an LLM must not invent prices.
        return {
            "available": False,
            "reason": "Message parsing uses the deterministic parser, not the AI provider",
            "observations": [],
        }


async def get_ai_provider() -> AiProvider:
    try:
        config = await get_active_config(get_db(), "ai")
    except Exception as error:
        logger.warning("could not read AI integration: %s", error)
        return UnavailableAiProvider()
    if config and config.get("api_key"):
        return LlmAiProvider(config)
    return UnavailableAiProvider()
