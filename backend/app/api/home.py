"""Home — 'What do I need to know today?' (PRD §26-§30)."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import User
from app.services.market import market_summary, snapshots_for, top_movers

router = APIRouter(tags=["home"])

EXPLORE_LIMIT = 10


@router.get("/home")
async def home(user: User = Depends(get_current_user)):
    db = get_db()

    watch_docs = await db.watchlist.find({"user_id": user.id}).to_list(500)
    watch_ids = [doc["commodity_id"] for doc in watch_docs]

    all_snapshots = await snapshots_for(db)
    by_id = {s["id"]: s for s in all_snapshots}
    watchlist = [by_id[cid] for cid in watch_ids if cid in by_id]

    movers = top_movers(all_snapshots, limit=3)
    summary = market_summary(watchlist or all_snapshots)

    up = [s for s in watchlist if s["has_data"] and s["change_pct"] > 0]
    down = [s for s in watchlist if s["has_data"] and s["change_pct"] < 0]
    positive_pool = [s for s in all_snapshots if s["has_data"]]
    market_positive = (
        round(
            len([s for s in positive_pool if s["change_pct"] > 0]) / len(positive_pool) * 100
        )
        if positive_pool
        else 0
    )

    updates_count = await db.market_news.count_documents({"is_market_wide": True})

    explore = [
        s for s in all_snapshots if s["id"] not in set(watch_ids) and s["has_data"]
    ]
    explore.sort(key=lambda s: -abs(s["change_pct"]))

    last_updated = max(
        (s["last_updated"] for s in all_snapshots if s["last_updated"]), default=None
    )

    return {
        "pulse": {
            "headline": summary["headline"],
            "watchlist_up": len(up),
            "watchlist_down": len(down),
            "updates_count": updates_count,
            "market_positive_pct": market_positive,
            "outlook": [
                {"id": s["id"], "name": s["name"], "trend": s["trend"], "slug": s["slug"]}
                for s in watchlist[:3]
            ],
        },
        "snapshot": watchlist,
        "summary": summary,
        "movers": movers,
        "explore": explore[:EXPLORE_LIMIT],
        "last_updated": last_updated,
    }


@router.get("/notifications")
async def notifications(user: User = Depends(get_current_user)):
    db = get_db()
    docs = (
        await db.notifications.find({"user_id": user.id}).sort("created_at", -1).to_list(100)
    )
    items = [
        {
            "id": str(doc["_id"]),
            "type": doc.get("notif_type"),
            "title": doc.get("title"),
            "body": doc.get("body"),
            "read": doc.get("read", False),
            "created_at": doc.get("created_at"),
        }
        for doc in docs
    ]
    return {"items": items, "unread": len([i for i in items if not i["read"]])}


@router.post("/notifications/read-all")
async def mark_all_read(user: User = Depends(get_current_user)):
    db = get_db()
    await db.notifications.update_many({"user_id": user.id}, {"$set": {"read": True}})
    return {"success": True}
