#!/usr/bin/env python3
"""Gate for a MandiVista news package. Usage: check_package.py <story_dir>"""
import json, re, sys, pathlib
d = pathlib.Path(sys.argv[1]); errs = []; warn = []
need = ["fact_check.md","brief.md","impact.md","storyboard.json","vo.txt","caption.txt","carousel_spec.json","story_spec.json"]
for f in need:
    if not (d/f).exists(): errs.append(f"missing {f}")
if errs: print("\n".join("FAIL "+e for e in errs)); sys.exit(1)
PROV = {"AUTHENTIC_FOOTAGE","SOURCED_IMAGE","GENERATED_ILLUSTRATION","DATA_VIZ"}
fc = (d/"fact_check.md").read_text()
rows = {}
for m in re.finditer(r"^\|\s*(C\d+)\s*\|.*\|\s*(VERIFIED|PARTIAL|UNVERIFIED|CONTRADICTED)\s*\|", fc, re.M):
    rows[m.group(1)] = m.group(2)
if not rows: errs.append("fact_check.md has no ledger rows (| C1 | ... | STATUS |)")
if not re.search(r"https?://", fc): errs.append("fact_check.md has no source URLs")
sb = json.loads((d/"storyboard.json").read_text())
scenes = sb.get("scenes", [])
if len(scenes) < 5: errs.append("fewer than 5 scenes")
for s in scenes:
    n = s.get("n")
    if s.get("provenance") not in PROV: errs.append(f"scene {n}: provenance missing/invalid")
    for k in ("visual","narration","caption"):
        if not s.get(k): errs.append(f"scene {n}: no {k}")
    refs = s.get("claim_refs", [])
    if not refs and s.get("provenance") != "GENERATED_ILLUSTRATION": errs.append(f"scene {n}: no claim_refs")
    for r in refs:
        if r not in rows: errs.append(f"scene {n}: unknown claim {r}")
        elif rows[r] in ("UNVERIFIED","CONTRADICTED"): errs.append(f"scene {n}: uses {rows[r]} claim {r}")
    if s.get("provenance") in ("AUTHENTIC_FOOTAGE","SOURCED_IMAGE") and not s.get("asset_source"): errs.append(f"scene {n}: real asset without asset_source/licence")
    if s.get("provenance") == "GENERATED_ILLUSTRATION" and "illustration" not in s.get("caption","").lower() and not s.get("tag_illustration"): errs.append(f"scene {n}: generated scene not tagged 'Illustration'")
cap = (d/"caption.txt").read_text()
tags = re.findall(r"#\w+", cap)
if len(tags) > 5: errs.append(f"{len(tags)} hashtags (max 5)")
if "not investment advice" not in cap.lower(): warn.append("caption lacks disclaimer line")
if not re.search(r"https?://|Sources?:", cap): errs.append("caption has no Sources line")
if "DRAFT" not in (d/"brief.md").read_text(): warn.append("brief.md not marked DRAFT")
for w in warn: print("WARN", w)
for e in errs: print("FAIL", e)
print("PASS" if not errs else f"{len(errs)} problem(s)"); sys.exit(1 if errs else 0)
