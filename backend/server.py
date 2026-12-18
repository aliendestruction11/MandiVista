"""MandiVista API — application assembly.

Every route lives under /api. Feature routers are mounted here so data providers,
the AI engine and the WhatsApp ingestion module can be swapped or extended
without touching the app surface (PRD §1, §82).
"""

import asyncio
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from fastapi import APIRouter, FastAPI  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402

from app.api import (  # noqa: E402
    admin,
    admin_control,
    admin_pricing,
    admin_ingest,
    admin_prices,
    admin_outlook,
    alerts,
    auth,
    businesses,
    commodities,
    connect,
    contacts,
    home,
    integrations,
    legal,
    market,
    media,
    news,
    notifications,
    onboarding,
    payments,
    payments_google,
    plans,
    profile,
    reference,
    watchlist,
)
from app.core.config import settings  # noqa: E402
from app.core.db import close_client, ensure_indexes  # noqa: E402
from app.seed import run_seed  # noqa: E402
from app.seed_directory import run_directory_seed  # noqa: E402
from app.seed_admin import run_admin_seed  # noqa: E402
from app.seed_encyclopedia import run_batch4_seed  # noqa: E402
from app.seed_news import seed_real_news  # noqa: E402

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("mandivista")


#: How often the scheduled sweep looks for alerts whose target has been crossed.
ALERT_SWEEP_SECONDS = 30 * 60


async def _sea_daily():
    """Fetch SEA's weekly export prices once a day (the PDF changes weekly; re-saving is harmless)."""
    from app.services import sea

    while True:
        try:
            await sea.refresh(get_db())
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # the source being down must never take the API with it
            logger.warning("SEA refresh failed: %s", exc)
        await asyncio.sleep(24 * 3600)


async def _alert_sweep():
    """Evaluate every active price alert on a schedule and push what fires.

    Reading the Alerts screen also evaluates, but a user who never opens the app would
    otherwise never hear that their target was hit.
    """
    from app.services.alerts import evaluate_all

    await asyncio.sleep(60)  # let start-up seeding finish first
    while True:
        try:
            result = await evaluate_all(get_db())
            if result["triggered"]:
                logger.info("Alert sweep: %s triggered for %s users", result["triggered"], result["users"])
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # a sweep failure must never take the API with it
            logger.warning("Alert sweep failed: %s", exc)
        await asyncio.sleep(ALERT_SWEEP_SECONDS)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_indexes()
    await run_seed()
    await run_directory_seed()
    await run_batch4_seed()
    await seed_real_news()
    await run_admin_seed()
    logger.info(
        "MandiVista API ready (sms=%s, ai=%s)", settings.SMS_PROVIDER, settings.AI_PROVIDER
    )
    sea_task = asyncio.create_task(_sea_daily())
    alert_task = asyncio.create_task(_alert_sweep())
    yield
    alert_task.cancel()
    sea_task.cancel()
    close_client()


app = FastAPI(title="MandiVista API", version="1.0.0", lifespan=lifespan)

from app.core.db import get_db  # noqa: E402
from app.services.ai import get_ai_provider  # noqa: E402
from app.services.integrations import get_active_config  # noqa: E402
from app.services.sms import get_sms_provider  # noqa: E402

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"service": "MandiVista", "status": "ok"}


@api_router.get("/health")
async def health():
    """Which integrations are actually live, read from the admin settings."""
    sms = await get_sms_provider()
    ai = await get_ai_provider()
    return {
        "status": "ok",
        "sms_provider": sms.name,
        "ai_provider": ai.name,
        "payments": "razorpay" if await get_active_config(get_db(), "razorpay") else "not_connected",
        "android_payments": (
            "google_play" if await get_active_config(get_db(), "google_play") else "not_connected"
        ),
    }


api_router.include_router(auth.router)
api_router.include_router(onboarding.router)
api_router.include_router(reference.router)
api_router.include_router(contacts.router)
api_router.include_router(home.router)
api_router.include_router(watchlist.router)
api_router.include_router(connect.router)
api_router.include_router(businesses.router)
api_router.include_router(market.router)
api_router.include_router(commodities.router)
api_router.include_router(news.router)
api_router.include_router(profile.router)
api_router.include_router(alerts.router)
api_router.include_router(notifications.router)
api_router.include_router(plans.router)
api_router.include_router(admin.router)
api_router.include_router(admin_control.router)
api_router.include_router(admin_pricing.router)
api_router.include_router(admin_ingest.router)
api_router.include_router(admin_prices.router)
api_router.include_router(admin_outlook.router)
api_router.include_router(media.router)
api_router.include_router(integrations.router)
api_router.include_router(payments.router)
api_router.include_router(payments_google.router)
api_router.include_router(legal.router)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    # Auth is a bearer header, never a cookie, so browsers need no credentialed
    # CORS. CORS_ORIGINS (comma-separated) narrows the web origins in production.
    allow_credentials=False,
    allow_origins=[o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- the web app itself
# The Expo web build lives in backend/web and is served at /api/app/. It sits under /api
# because that is the part of the live address that reaches this server: the host keeps the
# front door ("/") for its own phone-preview page. The build has the live address and the
# /api/app/ base baked in; see docs/web-build.md to rebuild it.
from pathlib import Path  # noqa: E402

from fastapi.responses import FileResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

_WEB = Path(__file__).parent / "web"


class _SinglePageApp(StaticFiles):
    """Static files, and the app's own index.html for a screen path like /login."""

    async def get_response(self, path, scope):
        try:
            response = await super().get_response(path, scope)
        except Exception:
            response = None
        if response is not None and response.status_code != 404:
            return response
        if path.startswith(("_expo/", "assets/")) or "." in path.rsplit("/", 1)[-1]:
            return response if response is not None else FileResponse(_WEB / "index.html", status_code=404)
        return FileResponse(_WEB / "index.html")


if (_WEB / "index.html").is_file():
    app.mount("/api/app", _SinglePageApp(directory=str(_WEB), html=True), name="web")
