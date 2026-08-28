"""Pluggable SMS delivery.

MandiVista never talks to a provider directly — every caller goes through
`get_sms_provider()`. Swapping MSG91/Twilio in later is a config change plus one
class, with zero changes to the auth routes.
"""

import logging
from abc import ABC, abstractmethod

from app.core.config import settings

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

    async def send_otp(self, mobile: str, code: str) -> bool:
        logger.info("[SMS:console] OTP for %s is %s", mobile, code)
        return True

    @property
    def exposes_code(self) -> bool:
        return True


class Msg91SmsProvider(SmsProvider):
    """Placeholder for the Indian provider. Activated by setting SMS_PROVIDER=msg91
    and supplying MSG91_AUTH_KEY / MSG91_TEMPLATE_ID."""

    name = "msg91"

    async def send_otp(self, mobile: str, code: str) -> bool:
        raise NotImplementedError(
            "MSG91 credentials not configured yet. Set SMS_PROVIDER=console for development."
        )


_PROVIDERS: dict[str, type[SmsProvider]] = {
    "console": ConsoleSmsProvider,
    "msg91": Msg91SmsProvider,
}


def get_sms_provider() -> SmsProvider:
    provider_cls = _PROVIDERS.get(settings.SMS_PROVIDER)
    if provider_cls is None:
        raise RuntimeError(f"Unknown SMS_PROVIDER '{settings.SMS_PROVIDER}'")
    return provider_cls()
