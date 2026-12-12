"""Pluggable SMS delivery.

MandiVista never talks to a provider directly — every caller goes through
`get_sms_provider()`. The provider is whatever a super admin has tested and
activated in Admin → Integrations; until then the console provider keeps the OTP
flow testable in development.
"""

import logging
from abc import ABC, abstractmethod
from typing import Any, Optional

import httpx

from app.core.config import settings
from app.core.db import get_db
from app.services.integrations import get_active_config

logger = logging.getLogger(__name__)


class SmsProvider(ABC):
    name: str

    @abstractmethod
    async def send_otp(self, mobile: str, code: str) -> bool:
        """Deliver the OTP. Return True when the provider accepted the message."""

    @property
    def exposes_code(self) -> bool:
        """Dev-only providers may echo the code back to the client."""
        return False


class ConsoleSmsProvider(SmsProvider):
    """Development provider — writes the OTP to the backend log and echoes it to
    the client so the app is testable before SMS credentials exist."""

    name = "console"

    def __init__(self, echo: bool = True):
        # Only echo the code to the client when the deployment explicitly asked
        # for console SMS. A fallback (SMS_PROVIDER=msg91 but no active
        # credentials yet) logs the code but never shows it on screen.
        self._echo = echo

    async def send_otp(self, mobile: str, code: str) -> bool:
        logger.info("[SMS:console] OTP for %s is %s", mobile, code)
        return True

    @property
    def exposes_code(self) -> bool:
        return self._echo


class Msg91SmsProvider(SmsProvider):
    name = "msg91"

    def __init__(self, config: dict[str, Any]):
        self._config = config

    async def send_otp(self, mobile: str, code: str) -> bool:
        payload: dict[str, Any] = {
            "template_id": self._config["template_id"],
            "mobile": f"91{mobile}",
            "otp": code,
        }
        if self._config.get("sender_id"):
            payload["sender"] = self._config["sender_id"]
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                "https://control.msg91.com/api/v5/otp",
                json=payload,
                headers={"authkey": self._config["auth_key"], "Content-Type": "application/json"},
            )
        if response.status_code == 200 and "error" not in response.text.lower():
            return True
        logger.error("[SMS:msg91] send failed: %s %s", response.status_code, response.text[:200])
        return False


class TwilioSmsProvider(SmsProvider):
    name = "twilio"

    def __init__(self, config: dict[str, Any]):
        self._config = config

    async def send_otp(self, mobile: str, code: str) -> bool:
        sid = self._config["account_sid"]
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                data={
                    "To": f"+91{mobile}",
                    "From": self._config["from_number"],
                    "Body": f"{code} is your MandiVista verification code. It expires in 5 minutes.",
                },
                auth=(sid, self._config["auth_token"]),
            )
        if response.status_code in (200, 201):
            return True
        logger.error("[SMS:twilio] send failed: %s %s", response.status_code, response.text[:200])
        return False


_LIVE_PROVIDERS = {"msg91": Msg91SmsProvider, "twilio": TwilioSmsProvider}


async def get_sms_provider() -> SmsProvider:
    """Activated admin credentials win; otherwise fall back to the env setting."""
    config: Optional[dict[str, Any]] = None
    try:
        config = await get_active_config(get_db(), "sms")
    except Exception as error:  # never block a login on a settings lookup
        logger.warning("could not read SMS integration: %s", error)

    if config:
        provider_cls = _LIVE_PROVIDERS.get(config["provider"])
        if provider_cls:
            return provider_cls(config)
        logger.error("unknown active SMS provider '%s'", config["provider"])

    if settings.SMS_PROVIDER != "console":
        logger.warning(
            "SMS_PROVIDER=%s has no active credentials; OTPs go to the log only",
            settings.SMS_PROVIDER,
        )
        return ConsoleSmsProvider(echo=False)
    return ConsoleSmsProvider()
