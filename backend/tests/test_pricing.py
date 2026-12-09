from datetime import datetime, timedelta, timezone

from app.services.pricing import apply_offer, offer_is_live

NOW = datetime.now(timezone.utc)


def test_apply_offer():
    assert apply_offer(599, None) == 599
    assert apply_offer(599, {"kind": "percent", "value": 30}) == 419
    assert apply_offer(59, {"kind": "flat", "value": 20}) == 39
    assert apply_offer(59, {"kind": "flat", "value": 500}) == 1  # never zero


def test_offer_window_and_limits():
    base = {"kind": "percent", "value": 10, "active": True}
    assert offer_is_live(base, "monthly")
    assert not offer_is_live({**base, "active": False}, "monthly")
    assert not offer_is_live({**base, "applies_to": "yearly"}, "monthly")
    assert not offer_is_live({**base, "starts_at": NOW + timedelta(days=1)}, "monthly")
    assert not offer_is_live({**base, "ends_at": NOW - timedelta(days=1)}, "monthly")
    assert not offer_is_live({**base, "max_uses": 5, "used": 5}, "monthly")
    assert offer_is_live({**base, "max_uses": 5, "used": 4}, "monthly")
