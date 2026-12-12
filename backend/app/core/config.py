"""Central configuration. Every value comes from the environment — no inline fallbacks
for anything security-sensitive so that a missing variable fails fast at boot."""

import os


class Settings:
    # --- Database -------------------------------------------------------
    MONGO_URL: str = os.environ["MONGO_URL"]

    # --- WhatsApp Business (optional until the account is connected) -----
    WHATSAPP_VERIFY_TOKEN: str = os.environ.get("WHATSAPP_VERIFY_TOKEN", "")
    WHATSAPP_APP_SECRET: str = os.environ.get("WHATSAPP_APP_SECRET", "")
    DB_NAME: str = os.environ["DB_NAME"]

    # --- Auth / JWT -----------------------------------------------------
    JWT_SECRET: str = os.environ["JWT_SECRET"]
    JWT_ALGORITHM: str = os.environ["JWT_ALGORITHM"]
    ACCESS_TOKEN_TTL_MINUTES: int = int(os.environ["ACCESS_TOKEN_TTL_MINUTES"])
    REFRESH_TOKEN_TTL_DAYS: int = int(os.environ["REFRESH_TOKEN_TTL_DAYS"])

    # --- OTP ------------------------------------------------------------
    OTP_LENGTH: int = int(os.environ["OTP_LENGTH"])
    OTP_TTL_SECONDS: int = int(os.environ["OTP_TTL_SECONDS"])
    OTP_MAX_ATTEMPTS: int = int(os.environ["OTP_MAX_ATTEMPTS"])
    OTP_RESEND_COOLDOWN_SECONDS: int = int(os.environ["OTP_RESEND_COOLDOWN_SECONDS"])
    OTP_MAX_SENDS_PER_HOUR: int = int(os.environ["OTP_MAX_SENDS_PER_HOUR"])

    # --- Pluggable providers -------------------------------------------
    # SMS_PROVIDER: "console" (dev) — swap to "msg91"/"twilio" once credentials arrive.
    SMS_PROVIDER: str = os.environ["SMS_PROVIDER"]
    # AI_PROVIDER: "none" until the user supplies their own OpenAI/Anthropic/Gemini key.
    AI_PROVIDER: str = os.environ["AI_PROVIDER"]

    # --- Subscription rules (PRD §23, §71, §72) -------------------------
    FREE_DAILY_CONTACT_LIMIT: int = int(os.environ["FREE_DAILY_CONTACT_LIMIT"])
    PRO_TRIAL_DAYS: int = int(os.environ["PRO_TRIAL_DAYS"])

    # --- Owner account ---------------------------------------------------
    # The mobile number that is the super admin. Set it on any deployed host. When it is
    # set, that number's login code is never echoed back by the dev SMS provider, so the
    # owner account cannot be signed into by someone who merely knows the number.
    ADMIN_MOBILE: str = os.environ.get("ADMIN_MOBILE", "").strip()
    # Synthetic prices, invented WhatsApp groups and sample queue messages exist only
    # for local development and the automated tests. Off unless explicitly turned on,
    # so a deployed database starts with real data only.
    SEED_DEMO_DATA: bool = os.environ.get("SEED_DEMO_DATA", "").strip().lower() in ("1", "true", "yes")

    @property
    def is_dev_sms(self) -> bool:
        return self.SMS_PROVIDER == "console"


settings = Settings()
