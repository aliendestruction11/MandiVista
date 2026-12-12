#!/usr/bin/env python3
"""Extra gate for history packages. Usage: check_history.py <story_dir>"""
import json, re, sys, pathlib
d = pathlib.Path(sys.argv[1]); errs = []; warn = []
tp = d/"timeline.json"
if not tp.exists(): print("FAIL missing timeline.json"); sys.exit(1)
fc = (d/"fact_check.md").read_text() if (d/"fact_check.md").exists() else ""
rows = dict(re.findall(r"^\|\s*(C\d+)\s*\|.*\|\s*(VERIFIED|PARTIAL|UNVERIFIED|CONTRADICTED)\s*\|", fc, re.M))
tl = json.loads(tp.read_text())
if len(tl) < 3: errs.append("timeline has fewer than 3 entries")
for e in tl:
    for k in ("date","event","claim","confidence","source"):
        if not e.get(k): errs.append(f"timeline entry {e.get('date','?')}: missing {k}")
    if e.get("claim") and e["claim"] not in rows: errs.append(f"timeline: unknown claim {e['claim']}")
    if e.get("source") and not str(e["source"]).startswith("http"): errs.append(f"timeline {e.get('date')}: source not a URL")
sb = json.loads((d/"storyboard.json").read_text()) if (d/"storyboard.json").exists() else {"scenes":[]}
for s in sb["scenes"]:
    if rows.get(next(iter(s.get("claim_refs") or [None]), None)) == "PARTIAL":
        t = s.get("narration","").lower()
        if not re.search(r"according to|per those|reported|reports|one analysis|estimate|records|shows|found", t):
            warn.append(f"scene {s.get('n')}: PARTIAL claim narrated without attribution wording")
    if s.get("provenance") == "GENERATED_ILLUSTRATION" and not s.get("gen_prompt"): warn.append(f"scene {s.get('n')}: illustration has no gen_prompt")
imp = (d/"impact.md").read_text() if (d/"impact.md").exists() else ""
if "OPEN:" in imp: warn.append("impact.md has OPEN item(s): current-market link missing - blocks approval")
for w in warn: print("WARN", w)
for e in errs: print("FAIL", e)
print("PASS" if not errs else f"{len(errs)} problem(s)"); sys.exit(1 if errs else 0)
