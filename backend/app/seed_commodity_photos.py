"""Temporary commodity photographs.

Real photographs of each commodity, pulled from Wikimedia (freely licensed) and
copied into our own object storage so nothing hotlinks a third party. These are
placeholders: an admin can replace any of them from Commodity Photos, and every
screen picks the new one up because screens read `photo_url` off the commodity
record instead of bundling an image.

Run:  python -m app.seed_commodity_photos
"""

import asyncio
import logging
import re
import time
from uuid import uuid4

import requests

from app.core.db import get_db
from app.services.storage import commodity_photo_path, put_object

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# slug -> Wikipedia article whose lead image is a photograph of that commodity
ARTICLES = {
    "coriander-seed": "Coriander",
    "jeera": "Cumin",
    "turmeric": "Turmeric",
    "red-chilli": "Chili_pepper",
    "fennel": "Fennel",
    "wheat": "Wheat",
    "maize": "Maize",
    "paddy": "Rice",
    "barley": "Barley",
    "chana": "Chickpea",
    "tur-arhar": "Pigeon_pea",
    "moong": "Mung_bean",
    "urad": "Vigna_mungo",
    "soybean": "Soybean",
    "mustard": "Mustard_seed",
    "groundnut": "Peanut",
    "cotton": "Cotton",
    "kapas-narma": "Cotton",
}

# Commodities whose Wikipedia lead image is a botanical illustration rather than a
# photograph get an explicit Wikimedia Commons photograph instead (PRD §57).
COMMONS_FILES = {
    "barley": "Barley_grains.jpg",
    "coriander-seed": "Coriander_seeds.jpg",
    "jeera": "Cumin.jpg",
    "turmeric": "Curcuma_longa_roots.jpg",
    "fennel": "Fennel_seeds.jpg",
    "maize": "Corn_kernels.jpg",
    "chana": "Chana.jpg",
    "tur-arhar": "Split_pigeon_peas.jpg",
    "mustard": "Mustard.png",
    "groundnut": "Peanuts.jpg",
    "moong": "Mung_beans_(Vigna_radiata).jpg",
    "urad": "Black_gram.jpg",
}

SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/{title}"
FILE_PATH = "https://commons.wikimedia.org/wiki/Special:FilePath/{file}?width=800"
HEADERS = {"User-Agent": "MandiVista/1.0 (commodity photo seed)"}
CONTENT_TYPES = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}


def fetch_commons_file(file_name: str) -> tuple[bytes, str] | None:
    """Special:FilePath serves the original when the requested width is too large."""
    try:
        response = requests.get(FILE_PATH.format(file=file_name), headers=HEADERS, timeout=60)
    except requests.RequestException as error:
        logger.warning("network error for %s: %s", file_name, error)
        return None
    if response.status_code != 200 or not response.headers.get("Content-Type", "").startswith("image/"):
        logger.warning("could not download commons file %s (%s)", file_name, response.status_code)
        return None
    extension = file_name.rsplit(".", 1)[-1].lower()
    return response.content, extension if extension in CONTENT_TYPES else "jpg"


def fetch_photo(title: str) -> tuple[bytes, str] | None:
    try:
        return _fetch_photo(title)
    except requests.RequestException as error:
        logger.warning("network error for %s: %s", title, error)
        return None


def _fetch_photo(title: str) -> tuple[bytes, str] | None:
    summary = requests.get(SUMMARY.format(title=title), headers=HEADERS, timeout=30)
    if summary.status_code != 200:
        logger.warning("no summary for %s (%s)", title, summary.status_code)
        return None
    payload = summary.json()
    source = (payload.get("thumbnail") or {}).get("source")
    if not source:
        logger.warning("no image for %s", title)
        return None
    # Ask for a bigger render than the default thumbnail, and drop tracking params.
    source = source.split("?")[0].replace("//thumb.wikimedia.org/", "//upload.wikimedia.org/")
    source = re.sub(r"/\d+px-", "/800px-", source)
    image = requests.get(source, headers=HEADERS, timeout=60)
    if image.status_code != 200:
        # A requested width larger than the original is a 400 — ask for the original instead.
        return fetch_commons_file(source.rsplit("/", 1)[-1].split("px-", 1)[-1])
    extension = source.rsplit(".", 1)[-1].lower()
    if extension not in CONTENT_TYPES:
        extension = "jpg"
    return image.content, extension


async def seed_commodity_photos(force: bool = False) -> None:
    db = get_db()
    updated = 0
    async for commodity in db.commodities.find({}):
        slug = commodity.get("slug")
        title = ARTICLES.get(slug)
        if not title:
            continue
        existing = commodity.get("photo_url")
        if existing and not force:
            continue

        commons_file = COMMONS_FILES.get(slug)
        if commons_file:
            photo = await asyncio.to_thread(fetch_commons_file, commons_file)
        else:
            photo = await asyncio.to_thread(fetch_photo, title)
        if not photo:  # Wikimedia rate limits bursts — wait and try once more
            await asyncio.sleep(3)
            commons_file = COMMONS_FILES.get(slug)
        if commons_file:
            photo = await asyncio.to_thread(fetch_commons_file, commons_file)
        else:
            photo = await asyncio.to_thread(fetch_photo, title)
        if not photo:
            continue
        data, extension = photo
        # Unique filename per run: overwriting a path would keep serving the cached image.
        path = commodity_photo_path(str(commodity["_id"]), f"placeholder-{uuid4().hex[:8]}.{extension}")
        try:
            await asyncio.to_thread(put_object, path, data, CONTENT_TYPES[extension])
        except Exception as error:  # storage unavailable — leave the tile placeholder in place
            logger.warning("upload failed for %s: %s", slug, error)
            continue
        await db.commodities.update_one(
            {"_id": commodity["_id"]},
            {
                "$set": {
                    "photo_url": f"/api/media/{path}",
                    "photo_credit": f"Wikimedia — {(commons_file or title).replace('_', ' ')}",
                }
            },
        )
        updated += 1
        logger.info("photo set for %s", slug)
        time.sleep(1)

    logger.info("commodity photos updated: %s", updated)


if __name__ == "__main__":
    asyncio.run(seed_commodity_photos(force=False))
