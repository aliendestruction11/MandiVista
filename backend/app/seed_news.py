"""Real market stories the desk has written, loaded on every start.

Unlike the demo stories these are real, so they load whatever SEED_DEMO_DATA says. The
load is idempotent: each story has a fixed id (N001…) and is inserted once, never
overwritten, so an edit made in the admin panel survives a restart. Stories the desk
marked `hold` (a date or a fact still to confirm) are not loaded.
"""

import json
import logging
from datetime import datetime, timezone
from pathlib import Path

from app.core.db import get_db
from app.models.entities import MarketNews
from app.services.pipeline import find_commodity

logger = logging.getLogger(__name__)
SEED_FILE = Path(__file__).parent / "data" / "news_seed.json"

_CATEGORY = {"spices": "Spices", "pulses": "Pulses", "oilseeds": "Oilseeds", "oils": "Oilseeds",
             "grains": "Grains"}


def _when(text: str) -> datetime:
    parts = [int(p) for p in text.split("-")]
    return datetime(parts[0], parts[1], parts[2] if len(parts) > 2 else 1, tzinfo=timezone.utc)


async def seed_real_news() -> dict:
    db = get_db()
    stories = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    from app.api.admin_ingest import ensure_commodities
    from app.data.commodity_catalog import CATALOG

    catalog_slug = {name.lower(): slug for slug, name, *_ in CATALOG}

    def slug_for(name: str):
        return catalog_slug.get(name.lower()) or find_commodity(name)

    # Create the catalog commodities the stories name (a fresh production database has
    # only a handful until the first chat import), so a story is tagged from day one.
    await ensure_commodities(db, {s for st in stories for n in st["commodities"] if (s := slug_for(n))})
    by_name = {c["name"].lower(): c for c in await db.commodities.find({}).to_list(500)}
    by_slug = {c.get("slug"): c for c in by_name.values()}
    added, held, unmatched = 0, [], set()
    for story in stories:
        if story.get("hold"):
            held.append(story["id"])
            continue
        if await db.market_news.find_one({"external_id": story["id"]}, {"_id": 1}):
            continue
        found = []
        for name in story["commodities"]:
            hit = by_name.get(name.lower()) or by_slug.get(slug_for(name))
            if hit and hit not in found:
                found.append(hit)
            elif not hit:
                unmatched.add(name)
        cats = [_CATEGORY.get(c.get("category"), "Others") for c in found]
        category = max(set(cats), key=cats.count) if cats else "Others"
        doc = MarketNews(
            headline=story["headline"][:200], summary=story["summary"][:600],
            category=category, commodity_ids=[str(c["_id"]) for c in found],
            source_name=story["source_name"][:80], source_url=story.get("url"),
            published_at=_when(story["published"]), is_market_wide=not found,
        ).to_mongo()
        doc.update({"external_id": story["id"], "is_sample": False, "topic": story.get("topic"),
                    "date_precision": "day" if len(story["published"]) > 7 else "month",
                    "is_top": story["confidence"] == "high" and story["published"] >= "2026-11-20"})
        await db.market_news.insert_one(doc)
        added += 1
    if added or unmatched:
        logger.info("Real news: %d added, %d held back, unmatched names: %s", added, len(held), sorted(unmatched))
    return {"added": added, "held": held, "unmatched": sorted(unmatched)}
