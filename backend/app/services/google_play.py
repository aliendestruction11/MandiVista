"""Google Play subscription checks.

An Android purchase is never trusted because the app says so. The app hands the
server the purchase token Google gave it; this module asks Google's Android
Publisher API what that token really is, and the answer decides whether Pro is
granted and until when.

Credentials are a Google Cloud service-account key, typed into
Admin → Integrations like every other credential. Nothing is read from the
environment.

The access token is minted here rather than through google-auth's blocking
client, so that nothing in the request path waits on a synchronous socket.
"""

import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Optional

import httpx
import jwt

logger = logging.getLogger(__name__)

TOKEN_URL = "https://oauth2.googleapis.com/token"
API_ROOT = "https://androidpublisher.googleapis.com/androidpublisher/v3"
SCOPE = "https://www.googleapis.com/auth/androidpublisher"

#: Google's states in which a trader still has what they paid for:
#: a running subscription; one whose payment failed but which Google is still
#: retrying; and one whose auto-renewal has been switched off but whose paid
#: period has not run out yet. Google is explicit that the last of these keeps
#: its access — "the user retains access to the content until the end of the
#: current billing cycle" — and warns against taking it away early.
#:
#: Each of these is only good while `expiryTime` is still ahead. That matters:
#: cancelling during an account hold leaves the state CANCELED with an expiry
#: already in the past, and that trader is not entitled to anything.
ENTITLING_STATES = {
    "SUBSCRIPTION_STATE_ACTIVE",
    "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
    "SUBSCRIPTION_STATE_CANCELED",
}

#: Access tokens live an hour; keep each one until a minute before it lapses.
_token_cache: dict[str, tuple[str, float]] = {}


class PlayError(Exception):
    """Something was wrong with the credentials, the token, or Google's answer."""


def parse_expiry(value: str) -> Optional[datetime]:
    """Google's RFC3339 timestamp, tolerant of the trailing Z and fractional seconds."""
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def parse_service_account(raw: str) -> dict[str, Any]:
    """Read the service-account JSON an admin pasted in, with a plain complaint if it is wrong."""
    try:
        account = json.loads(raw)
    except (TypeError, ValueError):
        raise PlayError("That is not valid JSON. Paste the whole key file, including the braces.")
    if not isinstance(account, dict):
        raise PlayError("That JSON is not a service-account key file.")
    for field in ("client_email", "private_key", "token_uri"):
        if not account.get(field):
            raise PlayError(f"The key file has no {field}. Download it again from Google Cloud.")
    if "PRIVATE KEY" not in account["private_key"]:
        raise PlayError("The private_key in that file looks truncated.")
    return account


async def access_token(account: dict[str, Any]) -> str:
    """A bearer token for the Android Publisher API, cached until shortly before it lapses."""
    email = account["client_email"]
    cached = _token_cache.get(email)
    now = time.time()
    if cached and cached[1] > now:
        return cached[0]

    issued = int(now)
    assertion = jwt.encode(
        {
            "iss": email,
            "scope": SCOPE,
            "aud": account.get("token_uri") or TOKEN_URL,
            "iat": issued,
            "exp": issued + 3600,
        },
        account["private_key"],
        algorithm="RS256",
    )
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            account.get("token_uri") or TOKEN_URL,
            data={
                "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                "assertion": assertion,
            },
        )
    if response.status_code != 200:
        detail = ""
        try:
            detail = response.json().get("error_description") or response.json().get("error") or ""
        except ValueError:
            pass
        raise PlayError(f"Google would not accept the service account: {detail or response.status_code}")

    body = response.json()
    token = body.get("access_token")
    if not token:
        raise PlayError("Google returned no access token for the service account.")
    _token_cache[email] = (token, now + max(60, int(body.get("expires_in", 3600)) - 60))
    return token


async def _call(
    account: dict[str, Any],
    method: str,
    path: str,
    **kwargs: Any,
) -> httpx.Response:
    token = await access_token(account)
    async with httpx.AsyncClient(timeout=25) as client:
        return await client.request(
            method,
            f"{API_ROOT}{path}",
            headers={"Authorization": f"Bearer {token}"},
            **kwargs,
        )


async def fetch_subscription(config: dict[str, Any], purchase_token: str) -> dict[str, Any]:
    """What Google says about one purchase token. Raises PlayError if it cannot be read."""
    account = parse_service_account(config["service_account_json"])
    package = config["package_name"].strip()
    response = await _call(
        account,
        "GET",
        f"/applications/{package}/purchases/subscriptionsv2/tokens/{purchase_token}",
    )
    if response.status_code == 200:
        return response.json()
    if response.status_code in (400, 404):
        raise PlayError("Google does not recognise this purchase.")
    if response.status_code in (401, 403):
        raise PlayError(
            "Google refused the service account. Check that it is linked to this app in Play Console."
        )
    raise PlayError(f"Google returned {response.status_code} for this purchase.")


async def acknowledge(config: dict[str, Any], product_id: str, purchase_token: str) -> None:
    """Tell Google the purchase has been honoured.

    Google refunds any subscription that is not acknowledged within three days, so
    this is not optional. A purchase Google already considers acknowledged answers
    400, which is success as far as we are concerned.
    """
    account = parse_service_account(config["service_account_json"])
    package = config["package_name"].strip()
    response = await _call(
        account,
        "POST",
        f"/applications/{package}/purchases/subscriptions/{product_id}/tokens/{purchase_token}:acknowledge",
        json={},
    )
    if response.status_code in (200, 204):
        return
    if response.status_code == 400:
        logger.info("Play acknowledge returned 400; treating as already acknowledged")
        return
    raise PlayError(f"Google would not accept the acknowledgement ({response.status_code}).")


def read_state(purchase: dict[str, Any]) -> dict[str, Any]:
    """Pull the few things that matter out of Google's answer.

    `expiryTime` is Google's own word on how long the trader has paid for, so it is
    what the account's expiry is set from — never a cycle length worked out here.
    """
    line_items = purchase.get("lineItems") or []
    first = line_items[0] if line_items else {}
    state = purchase.get("subscriptionState") or ""
    expiry_at = parse_expiry(first.get("expiryTime") or "")
    return {
        "state": state,
        # Both halves matter: the right state, and a paid period that has not run out.
        "entitled": state in ENTITLING_STATES and bool(expiry_at) and expiry_at > datetime.now(timezone.utc),
        "product_id": first.get("productId") or "",
        "expiry": first.get("expiryTime") or "",
        "expiry_at": expiry_at,
        "auto_renewing": bool((first.get("autoRenewingPlan") or {}).get("autoRenewEnabled")),
        "acknowledged": purchase.get("acknowledgementState") == "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
        "test_purchase": "testPurchase" in purchase,
        "linked_token": purchase.get("linkedPurchaseToken") or "",
        "obfuscated_account_id": (
            (purchase.get("externalAccountIdentifiers") or {}).get("obfuscatedExternalAccountId") or ""
        ),
    }


def cycle_for_product(config: dict[str, Any], product_id: str) -> Optional[str]:
    """Which billing cycle a Play product stands for, by the IDs the admin configured."""
    if product_id and product_id == (config.get("product_monthly") or "").strip():
        return "monthly"
    if product_id and product_id == (config.get("product_yearly") or "").strip():
        return "yearly"
    return None
