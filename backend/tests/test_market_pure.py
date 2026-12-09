from app.services.market import pick_benchmark, top_movers


def _doc(day, market, price=100):
    return {"observed_on": day, "market_name": market, "modal_price": price}


def test_pinned_benchmark_wins_even_when_stale():
    docs = [_doc(f"2026-11-{d:02d}", "Lucknow") for d in (20, 25, 28)]
    docs += [_doc(f"2026-11-{d:02d}", "Jamnagar") for d in range(1, 30)] + [_doc("2026-12-05", "Junagadh")]
    assert pick_benchmark(docs, "Lucknow") == "Lucknow"
    assert pick_benchmark(docs, None) == "Jamnagar"


def test_movers_are_fresh_and_sane():
    snap = lambda n, pct, last: {"name": n, "has_data": True, "change_pct": pct, "last_updated": last}
    out = top_movers([snap("A", 29.0, "2026-12-05"), snap("B", 4.0, "2026-12-05"),
                      snap("C", 9.0, "2026-11-20"), snap("D", -3.0, "2026-12-05")])
    assert [g["name"] for g in out["gainers"]] == ["B", "D"] or [g["name"] for g in out["gainers"]][0] == "B"
    assert all(g["name"] not in ("A", "C") for g in out["gainers"])
