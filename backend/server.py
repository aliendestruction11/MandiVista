"""MandiVista API — application assembly.

Every route lives under /api. Feature routers are mounted here so data providers,
the AI engine and the WhatsApp ingestion module can be swapped or extended
without touching the app surface (PRD §1, §82).
"""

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
    alerts,
    auth,
    businesses,
    commodities,
    connect,
    contacts,
    home,
    market,
    media,
    news,
    notifications,
    onboarding,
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

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("mandivista")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_indexes()
    await run_seed()
    await run_directory_seed()
    await run_batch4_seed()
    await run_admin_seed()
    logger.info(
        "MandiVista API ready (sms=%s, ai=%s)", settings.SMS_PROVIDER, settings.AI_PROVIDER
    )
    yield
    close_client()


app = FastAPI(title="MandiVista API", version="1.0.0", lifespan=lifespan)

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"service": "MandiVista", "status": "ok"}


@api_router.get("/health")
async def health():
    return {
        "status": "ok",
        "sms_provider": settings.SMS_PROVIDER,
        "ai_provider": settings.AI_PROVIDER,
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
api_router.include_router(media.router)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
