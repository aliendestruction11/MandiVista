"""Super-admin integration settings.

Every third-party credential MandiVista needs can be typed into the admin panel,
stored encrypted, tested against the real provider, and then activated. Nothing
is read from the frontend and nothing is hardcoded: `get_active_config()` is the
only way the rest of the backend obtains a credential, and it returns None until
an admin has both tested and activated the integration.
"""

import logging
from datetime import datetime, timezone
from typing import Any, Optional

import httpx
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.services.crypto import EncryptionUnavailable, decrypt_secret, encrypt_secret, mask

logger = logging.getLogger(__name__)

COLLECTION = "integration_settings"


def _field(name: str, label: str, *, secret: bool = False, required: bool = True, hint: str = "", options: Optional[list[str]] = None) -> dict:
    return {
        "name": name,
        "label": label,
        "secret": secret,
        "required": required,
        "hint": hint,
        "options": options or [],
    }


# --------------------------------------------------------------- registry
INTEGRATIONS: dict[str, dict[str, Any]] = {
    "razorpay": {
        "label": "Razorpay — Payments",
        "purpose": "Collect Pro subscription payments.",
        "where": "Razorpay Dashboard → Account & Settings → API Keys. The webhook secret is under Webhooks.",
        "providers": {
            "razorpay": {
                "label": "Razorpay",
                "fields": [
                    _field("mode", "Mode", options=["test", "live"], hint="Start in test mode."),
                    _field("key_id", "Key ID", hint="Looks like rzp_test_xxxxxxxx"),
                    _field("key_secret", "Key Secret", secret=True),
                    _field("webhook_secret", "Webhook Secret", secret=True, required=False,
                           hint="Needed for automatic renewals and cancellations."),
                ],
            }
        },
    },
    "google_play": {
        "label": "Google Play — Android subscriptions",
        "purpose": (
            "Sell Pro inside the Android app. Google Play's own billing is the only way "
            "Play allows an app to charge for a subscription, so this is what Android "
            "traders pay through. Razorpay stays for the web."
        ),
        "where": (
            "Play Console → Monetise → Subscriptions for the product IDs. The key file comes "
            "from Google Cloud → IAM & Admin → Service Accounts → Keys → Add key → JSON, and "
            "that service account must then be granted access under Play Console → Users and "
            "permissions."
        ),
        "providers": {
            "google_play": {
                "label": "Google Play Billing",
                "fields": [
                    _field("package_name", "Package name", hint="com.mandivista.app"),
                    _field("service_account_json", "Service account key (JSON)", secret=True,
                           hint="Paste the whole downloaded file, braces included."),
                    _field("product_monthly", "Monthly subscription ID", hint="e.g. pro_monthly"),
                    _field("product_yearly", "Yearly subscription ID", hint="e.g. pro_yearly"),
                ],
            }
        },
    },
    "sms": {
        "label": "SMS / OTP",
        "purpose": "Deliver login OTPs to traders. Until this is active, the OTP is shown on screen for development.",
        "where": "MSG91: Dashboard → Authkey. Twilio: Console → Account SID and Auth Token.",
        "providers": {
            "msg91": {
                "label": "MSG91",
                "fields": [
                    _field("auth_key", "Auth Key", secret=True),
                    _field("template_id", "OTP Template ID"),
                    _field("sender_id", "Sender ID", required=False, hint="6-character DLT header."),
                ],
            },
            "twilio": {
                "label": "Twilio",
                "fields": [
                    _field("account_sid", "Account SID"),
                    _field("auth_token", "Auth Token", secret=True),
                    _field("from_number", "From number", hint="Include the country code, e.g. +1..."),
                ],
            },
        },
    },
    "ai": {
        "label": "AI Provider",
        "purpose": "Powers the AI market brief, commodity analysis and price outlook.",
        "where": "OpenAI: platform.openai.com/api-keys. Anthropic: console.anthropic.com. Gemini: aistudio.google.com/apikey.",
        "providers": {
            "openai": {
                "label": "OpenAI",
                "fields": [
                    _field("api_key", "API Key", secret=True),
                    _field("model", "Model", required=False, hint="Leave blank for gpt-4o-mini."),
                ],
            },
            "anthropic": {
                "label": "Anthropic (Claude)",
                "fields": [
                    _field("api_key", "API Key", secret=True),
                    _field("model", "Model", required=False, hint="Leave blank for claude-sonnet-4-5."),
                ],
            },
            "gemini": {
                "label": "Google Gemini",
                "fields": [
                    _field("api_key", "API Key", secret=True),
                    _field("model", "Model", required=False, hint="Leave blank for gemini-2.0-flash."),
                ],
            },
        },
    },
    "whatsapp": {
        "label": "WhatsApp / Meta",
        "purpose": "Receive mandi price messages straight from your WhatsApp groups.",
        "where": "Meta for Developers → your WhatsApp app → API Setup (phone number ID, access token) and App Settings (app secret).",
        "providers": {
            "meta": {
                "label": "Meta WhatsApp Business",
                "fields": [
                    _field("verify_token", "Verify Token", secret=True,
                           hint="Any random string — paste the same one into Meta."),
                    _field("app_secret", "App Secret", secret=True, required=False,
                           hint="Used to check that messages really came from Meta."),
                    _field("access_token", "Access Token", secret=True, required=False),
                    _field("phone_number_id", "Phone Number ID", required=False),
                ],
            }
        },
    },
    "market_data": {
        "label": "Market Data Source",
        "purpose": "Official mandi prices and arrivals to sit alongside WhatsApp reports.",
        "where": "AGMARKNET / data.gov.in: register at data.gov.in and copy your API key.",
        "providers": {
            "agmarknet": {
                "label": "AGMARKNET (data.gov.in)",
                "fields": [
                    _field("api_key", "API Key", secret=True),
                    _field("resource_id", "Resource ID", required=False,
                           hint="Leave blank for the daily mandi price resource."),
                ],
            },
            "custom": {
                "label": "Custom API",
                "fields": [
                    _field("base_url", "Base URL", hint="https://…"),
                    _field("api_key", "API Key", secret=True, required=False),
                    _field("test_path", "Test path", required=False, hint="e.g. /health"),
                    _field("auth_header", "Auth header name", required=False,
                           hint="Blank sends the key as ?api-key="),
                ],
            },
        },
    },
    "export_data": {
        "label": "Export Data Source",
        "purpose": "Export volumes, destinations and price realisation.",
        "where": "DGCI&S TRADESTAT or APEDA — request API access from the respective portal.",
        "providers": {
            "dgcis": {
                "label": "DGCI&S (TRADESTAT)",
                "fields": [
                    _field("base_url", "Base URL", hint="https://…"),
                    _field("api_key", "API Key", secret=True),
                    _field("test_path", "Test path", required=False),
                ],
            },
            "apeda": {
                "label": "APEDA",
                "fields": [
                    _field("base_url", "Base URL", hint="https://…"),
                    _field("api_key", "API Key", secret=True),
                    _field("test_path", "Test path", required=False),
                ],
            },
            "custom": {
                "label": "Custom API",
                "fields": [
                    _field("base_url", "Base URL", hint="https://…"),
                    _field("api_key", "API Key", secret=True, required=False),
                    _field("test_path", "Test path", required=False),
                    _field("auth_header", "Auth header name", required=False),
                ],
            },
        },
    },
}

AI_DEFAULT_MODELS = {
    "openai": "gpt-4o-mini",
    "anthropic": "claude-sonnet-4-5",
    "gemini": "gemini-2.0-flash",
}


class IntegrationError(RuntimeError):
    """A credential problem worth showing the admin verbatim."""


def _now() -> datetime:
    return datetime.now(timezone.utc)


def field_map(key: str, provider: str) -> dict[str, dict]:
    definition = INTEGRATIONS[key]["providers"][provider]
    return {field["name"]: field for field in definition["fields"]}


# --------------------------------------------------------------- storage
async def save_integration(
    db: AsyncIOMotorDatabase,
    key: str,
    provider: str,
    values: dict[str, str],
    admin_id: str,
) -> dict:
    """Store what the admin typed. Blank secret fields keep the existing secret."""
    if key not in INTEGRATIONS:
        raise IntegrationError("Unknown integration")
    if provider not in INTEGRATIONS[key]["providers"]:
        raise IntegrationError("Unknown provider for this integration")

    fields = field_map(key, provider)
    existing = await db[COLLECTION].find_one({"key": key}) or {}
    keep_secrets = existing.get("secrets", {}) if existing.get("provider") == provider else {}

    plain: dict[str, str] = {}
    secrets: dict[str, str] = {}
    for name, field in fields.items():
        raw = (values.get(name) or "").strip()
        if field["secret"]:
            if raw:
                secrets[name] = encrypt_secret(raw)
            elif name in keep_secrets:
                secrets[name] = keep_secrets[name]
        else:
            if field["options"] and raw and raw not in field["options"]:
                raise IntegrationError(f"{field['label']} must be one of {', '.join(field['options'])}")
            plain[name] = raw

    missing = [
        field["label"]
        for name, field in fields.items()
        if field["required"] and not (secrets.get(name) if field["secret"] else plain.get(name))
    ]
    if missing:
        raise IntegrationError(f"Missing: {', '.join(missing)}")

    await db[COLLECTION].update_one(
        {"key": key},
        {
            "$set": {
                "key": key,
                "provider": provider,
                "values": plain,
                "secrets": secrets,
                "is_active": False,  # a fresh credential must be tested and activated again
                "status": "configured",
                "last_test_ok": None,
                "last_test_message": None,
                "updated_at": _now(),
                "updated_by": admin_id,
            }
        },
        upsert=True,
    )
    return await describe(db, key)


async def set_active(db: AsyncIOMotorDatabase, key: str, active: bool, admin_id: str) -> dict:
    doc = await db[COLLECTION].find_one({"key": key})
    if not doc:
        raise IntegrationError("Save the credentials first")
    if active and not doc.get("last_test_ok"):
        raise IntegrationError("Run a successful connection test before activating")
    await db[COLLECTION].update_one(
        {"key": key},
        {"$set": {"is_active": active, "status": "active" if active else "configured",
                  "updated_at": _now(), "updated_by": admin_id}},
    )
    return await describe(db, key)


async def get_active_config(db: AsyncIOMotorDatabase, key: str) -> Optional[dict[str, Any]]:
    """The ONLY way the backend reads a credential. None until tested + activated."""
    doc = await db[COLLECTION].find_one({"key": key, "is_active": True})
    if not doc:
        return None
    try:
        return _resolve(doc)
    except EncryptionUnavailable as error:
        logger.error("integration %s could not be decrypted: %s", key, error)
        return None


def _resolve(doc: dict) -> dict[str, Any]:
    config: dict[str, Any] = {"provider": doc["provider"]}
    config.update(doc.get("values", {}))
    for name, encrypted in (doc.get("secrets") or {}).items():
        config[name] = decrypt_secret(encrypted)
    return config


async def describe(db: AsyncIOMotorDatabase, key: str) -> dict:
    """Admin-panel view: definitions plus masked state. Never a real secret."""
    definition = INTEGRATIONS[key]
    doc = await db[COLLECTION].find_one({"key": key})
    provider = (doc or {}).get("provider")
    saved_values = (doc or {}).get("values", {})
    saved_secrets = (doc or {}).get("secrets", {})

    masked: dict[str, str] = {}
    if provider and provider in definition["providers"]:
        for name, field in field_map(key, provider).items():
            if field["secret"]:
                if name in saved_secrets:
                    try:
                        masked[name] = mask(decrypt_secret(saved_secrets[name]))
                    except EncryptionUnavailable:
                        masked[name] = "•••• unreadable"
            else:
                masked[name] = saved_values.get(name, "")

    return {
        "key": key,
        "label": definition["label"],
        "purpose": definition["purpose"],
        "where": definition["where"],
        "providers": [
            {"key": provider_key, "label": spec["label"], "fields": spec["fields"]}
            for provider_key, spec in definition["providers"].items()
        ],
        "provider": provider,
        "values": masked,
        "is_active": bool((doc or {}).get("is_active")),
        "status": (doc or {}).get("status", "not_configured"),
        "last_test_ok": (doc or {}).get("last_test_ok"),
        "last_test_message": (doc or {}).get("last_test_message"),
        "last_tested_at": (doc or {}).get("last_tested_at"),
        "updated_at": (doc or {}).get("updated_at"),
    }


async def describe_all(db: AsyncIOMotorDatabase) -> list[dict]:
    return [await describe(db, key) for key in INTEGRATIONS]


# --------------------------------------------------------------- connection tests
async def test_integration(db: AsyncIOMotorDatabase, key: str) -> dict:
    doc = await db[COLLECTION].find_one({"key": key})
    if not doc:
        raise IntegrationError("Save the credentials first")
    config = _resolve(doc)

    try:
        ok, message = await _run_test(key, config)
    except httpx.HTTPError as error:
        ok, message = False, f"Could not reach the provider: {type(error).__name__}"
    except IntegrationError as error:
        ok, message = False, str(error)

    await db[COLLECTION].update_one(
        {"key": key},
        {"$set": {
            "last_test_ok": ok,
            "last_test_message": message,
            "last_tested_at": _now(),
            "status": "tested" if ok and not doc.get("is_active") else doc.get("status", "configured"),
        }},
    )
    return {"ok": ok, "message": message}


async def _run_test(key: str, config: dict[str, Any]) -> tuple[bool, str]:
    provider = config["provider"]

    if key == "razorpay":
        # Authenticated but charges nothing and creates nothing.
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                "https://api.razorpay.com/v1/payments",
                params={"count": 1},
                auth=(config["key_id"], config["key_secret"]),
            )
        if response.status_code == 200:
            live = config.get("mode") == "live"
            return True, f"Razorpay {'live' if live else 'test'} keys accepted."
        if response.status_code in (401, 403):
            return False, "Razorpay rejected this key pair."
        return False, f"Razorpay returned {response.status_code}."

    if key == "google_play":
        from app.services.google_play import PlayError, access_token, parse_service_account

        package = (config.get("package_name") or "").strip()
        if not package:
            raise IntegrationError("Enter the app's package name, e.g. com.mandivista.app")
        if not (config.get("product_monthly") or "").strip():
            raise IntegrationError("Enter the monthly subscription ID from Play Console")
        try:
            account = parse_service_account(config["service_account_json"])
            token = await access_token(account)
        except PlayError as error:
            return False, str(error)

        # Reads the app's subscription list: it confirms the key, the package name and
        # the Play Console link in one call, and changes nothing.
        async with httpx.AsyncClient(timeout=25) as client:
            response = await client.get(
                f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{package}/monetization/subscriptions",
                params={"pageSize": 1},
                headers={"Authorization": f"Bearer {token}"},
            )
        if response.status_code == 200:
            found = len(response.json().get("subscriptions") or [])
            if found:
                return True, "Google Play accepted the key and can see this app's subscriptions."
            return True, (
                "Google Play accepted the key, but this app has no subscriptions yet. "
                "Create them under Monetise → Subscriptions."
            )
        if response.status_code in (401, 403):
            return False, (
                "Google accepted the key but refused this app. Grant the service account access "
                "in Play Console → Users and permissions, then test again."
            )
        if response.status_code == 404:
            return False, f"Google Play has no app with the package name {package}."
        return False, f"Google Play returned {response.status_code}."

    if key == "sms" and provider == "msg91":
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                "https://control.msg91.com/api/balance.php",
                params={"authkey": config["auth_key"], "type": "4"},
            )
        body = response.text.strip()
        if response.status_code == 200 and body and "not" not in body.lower() and "error" not in body.lower():
            return True, f"MSG91 authkey accepted. SMS balance: {body}."
        return False, f"MSG91 rejected the authkey ({body[:80] or response.status_code})."

    if key == "sms" and provider == "twilio":
        sid = config["account_sid"]
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}.json",
                auth=(sid, config["auth_token"]),
            )
        if response.status_code == 200:
            return True, f"Twilio account {response.json().get('friendly_name', sid)} reachable."
        return False, f"Twilio rejected these credentials ({response.status_code})."

    if key == "ai":
        return await _test_ai(provider, config)

    if key == "whatsapp":
        token = config.get("access_token")
        phone_id = config.get("phone_number_id")
        if not token or not phone_id:
            if config.get("verify_token"):
                return True, (
                    "Verify token saved — Meta's webhook handshake will now succeed. "
                    "Add an access token and phone number ID to test the Meta API itself."
                )
            raise IntegrationError("Add a verify token, or an access token and phone number ID.")
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                f"https://graph.facebook.com/v21.0/{phone_id}",
                params={"access_token": token},
            )
        if response.status_code == 200:
            return True, f"Meta accepted the token for {response.json().get('display_phone_number', phone_id)}."
        detail = (response.json().get("error", {}) or {}).get("message", "")
        return False, f"Meta rejected the token: {detail or response.status_code}"

    if key in ("market_data", "export_data"):
        return await _test_data_source(provider, config)

    raise IntegrationError("No connection test available for this integration")


async def _test_ai(provider: str, config: dict[str, Any]) -> tuple[bool, str]:
    api_key = config["api_key"]
    model = (config.get("model") or "").strip() or AI_DEFAULT_MODELS[provider]

    async with httpx.AsyncClient(timeout=25) as client:
        if provider == "openai":
            response = await client.get(
                "https://api.openai.com/v1/models", headers={"Authorization": f"Bearer {api_key}"}
            )
        elif provider == "anthropic":
            response = await client.get(
                "https://api.anthropic.com/v1/models",
                headers={"x-api-key": api_key, "anthropic-version": "2023-06-01"},
            )
        else:
            response = await client.get(
                "https://generativelanguage.googleapis.com/v1beta/models", params={"key": api_key}
            )

    if response.status_code == 200:
        return True, f"{provider.title()} key accepted. Analysis will use {model}."
    if response.status_code in (401, 403):
        return False, f"{provider.title()} rejected this API key."
    return False, f"{provider.title()} returned {response.status_code}."


async def _test_data_source(provider: str, config: dict[str, Any]) -> tuple[bool, str]:
    if provider == "agmarknet":
        resource = (config.get("resource_id") or "").strip() or "9ef84268-d588-465a-a308-a864a43d0070"
        url = f"https://api.data.gov.in/resource/{resource}"
        params = {"api-key": config["api_key"], "format": "json", "limit": 1}
        headers: dict[str, str] = {}
    else:
        base = (config.get("base_url") or "").rstrip("/")
        if not base.startswith("https://"):
            raise IntegrationError("Base URL must start with https://")
        url = base + (config.get("test_path") or "")
        api_key = config.get("api_key") or ""
        header_name = (config.get("auth_header") or "").strip()
        params = {} if header_name or not api_key else {"api-key": api_key}
        headers = {header_name: api_key} if header_name and api_key else {}

    async with httpx.AsyncClient(timeout=25, follow_redirects=True) as client:
        response = await client.get(url, params=params, headers=headers)

    if response.status_code == 200:
        records = None
        try:
            records = len(response.json().get("records", []))
        except Exception:
            pass
        detail = f" {records} record(s) returned." if records is not None else ""
        return True, f"Source reachable and the key was accepted.{detail}"
    if response.status_code in (401, 403):
        return False, "The source rejected this API key."
    return False, f"The source returned {response.status_code}."
