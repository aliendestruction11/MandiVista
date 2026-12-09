"""Turn the uploaded commodity guide's free text into structured, printable blocks.

The guide ships one string per fact, written the way a trade desk writes notes:
`"eNAM / DMI tradable ranges (Range-1 / 2 / 3): moisture max 12 / 14 / 16%; ..."` or
`"HHB-67 Improved, HHB-226, RHB-121 – Hybrids"`. Rendered as-is that reads like a
scribbled note, so the parsers here split each line into the shape the screen draws:
a spec table, a labelled list, a chip group of seed codes, or a trade-grade row.

Nothing is invented: every value comes from the guide line it was parsed out of, and a
line that does not fit a known shape is passed through verbatim as plain text.
"""

import re

_DASH = "–"
#: A seed / cultivar code: letters next to digits ("GC-1", "HHB-67", "Co-0238", "86M86").
_CODE_RE = re.compile(r"(?:[A-Za-z][A-Za-z&'./-]{0,10}[- ]?\d[\dA-Za-z./-]*|\d{2,}[A-Za-z]+\d*)")
_VALUE_RE = re.compile(r"^([\d.,–≤≥<>\-]+)(.*)$")


def _split_top(text: str, seps: str) -> list[str]:
    """Split on `seps`, ignoring separators inside brackets."""
    depth, cur, out = 0, "", []
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch in seps and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [p.strip() for p in out if p.strip()]


def _find_top(text: str, ch: str) -> int:
    depth = 0
    for i, c in enumerate(text):
        if c in "([":
            depth += 1
        elif c in ")]":
            depth = max(0, depth - 1)
        elif c == ch and depth == 0:
            return i
    return -1


def _looks_like_code(token: str) -> bool:
    head = token.split(" (")[0].strip()
    return bool(head) and len(head) <= 34 and bool(_CODE_RE.search(head))


def _chip(token: str) -> tuple[str, str | None]:
    """"HHB-299 (high-iron biofortified)" -> ("HHB-299", "high-iron biofortified")."""
    if token.endswith(")") and " (" in token:
        code, _, note = token.partition(" (")
        return code.strip(), note[:-1].strip()
    return token.strip(), None


# --- varieties ---------------------------------------------------------------------


def _chip_like(token: str) -> bool:
    """A name a trader would read off a list, not a sentence: "RH-749", "Pusa Komal (vegetable)"."""
    if _DASH in token:  # a dash means prose ("341 - hot, good colour"), not a list entry
        return False
    code, note = _chip(token)
    return len(code) <= 24 and len(code.split()) <= 4 and (note is None or len(note) <= 40)


def _is_code_list(body: str) -> bool:
    parts = _split_top(body, ",;")
    if len(parts) < 2:
        return False
    codes = sum(1 for p in parts if _looks_like_code(p))
    if codes >= 2 and codes >= len(parts) * 0.6:
        return True
    chips = sum(1 for p in parts if _chip_like(p))
    # Two items have to be a clean pair; a longer list may carry one odd entry.
    return chips >= 2 and chips >= len(parts) * (1.0 if len(parts) == 2 else 0.75)


def _label_and_body(text: str) -> tuple[str | None, str]:
    """Pull the group label off a line, whether it leads ("Hybrids: ...") or trails ("... - Hybrids")."""
    i = _find_top(text, ":")
    if 0 < i <= 70:
        return text[:i].strip(), text[i + 1 :].strip()
    j = _find_top(text, _DASH)
    if j > 0:
        left, right = text[:j].strip(), text[j + 1 :].strip()
        if _is_code_list(left) and not _is_code_list(right):
            return right, left
    return None, text


def parse_varieties(item: dict) -> tuple[list[dict], list[dict]]:
    """Split the guide's variety lines into trade grades and groups of seed codes."""
    grades: list[dict] = []
    groups: list[dict] = []
    for line in item.get("varieties", []):
        label, body = _label_and_body(line)
        if not _is_code_list(body):
            grades.append(_grade_row(line))
            continue
        tokens = _split_top(body, ",;")
        if label is None and len(tokens) >= 2:
            # "AA-1, AA-2, AA-93 (NRCSS Ajmer)" — a trailing bracket names the series.
            code, note = _chip(tokens[-1])
            if note and "," not in note and not _CODE_RE.search(note):
                label, tokens[-1] = note, code
        codes, notes = [], []
        for token in tokens:
            code, note = _chip(token)
            codes.append(code)
            if note:
                notes.append(f"{code}: {note}")
        if label:
            label = label[0].upper() + label[1:]
        groups.append({"label": label, "codes": codes, "notes": notes})
    return grades, groups


def _grade_row(line: str) -> dict:
    """"Teja (S17) - very hot, deep red" -> name / qualifier / description."""
    name, description = line, None
    j = _find_top(line, _DASH)
    if j > 0:
        name, description = line[:j].strip(), line[j + 1 :].strip()
    else:
        i = _find_top(line, ":")
        if 0 < i <= 70:
            name, description = line[:i].strip(), line[i + 1 :].strip()
    qualifier = None
    if name.endswith(")") and name.count(" (") == 1 and len(name.split(" (")[1]) <= 60:
        name, _, qualifier = name.partition(" (")
        qualifier = qualifier[:-1].strip()
    return {
        "name": name.strip(),
        "qualifier": qualifier,
        "description": description or None,
        "use": None,
    }


# --- grades and specs --------------------------------------------------------------

_RANGE_RE = re.compile(r"^(?P<title>.*?)\s*\((?P<cols>Range[^)]*)\)\s*:\s*(?P<body>.+)$")


def _columns(text: str) -> list[str]:
    """"Range-1 / 2 / 3" -> ["Range 1", "Range 2", "Range 3"]."""
    parts = [p.strip() for p in text.split("/")]
    stem = re.sub(r"[-\s]*\d+$", "", parts[0]).strip() or "Range"
    out = []
    for p in parts:
        n = re.search(r"\d+", p)
        out.append(f"{stem} {n.group()}" if n else p)
    return out


def _split_slash(text: str) -> list[str]:
    """Split on " / " only, so "damaged/discoloured" stays one parameter name."""
    out, depth, cur, i = [], 0, "", 0
    while i < len(text):
        ch = text[i]
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if depth == 0 and text[i : i + 3] == " / ":
            out.append(cur)
            cur, i = "", i + 3
            continue
        cur += ch
        i += 1
    out.append(cur)
    return [p.strip() for p in out if p.strip()]


def _spec_row(part: str, width: int) -> dict | None:
    cells = _split_slash(part)
    if len(cells) != width:
        return None
    label, _, first = cells[0].rpartition(" ")
    if not label or not first:
        return None
    values = [first] + cells[1:]
    # "0.1 / 0.6 / 1.0%" — the unit is written once, at the end; give it to every cell.
    tail = _VALUE_RE.match(values[-1])
    if tail and tail.group(2):
        unit = tail.group(2)
        values = [v + unit if _VALUE_RE.fullmatch(v) else v for v in values[:-1]] + [values[-1]]
    qualifier = None
    for word in ("max", "min"):
        if label.lower().endswith(" " + word):
            label, qualifier = label[: -len(word) - 1].strip(), word
    return {"label": label[:1].upper() + label[1:], "qualifier": qualifier, "values": values}


def parse_specs(item: dict) -> list[dict]:
    """One block per guide line: a table of graded ranges, a labelled list, or plain text."""
    blocks: list[dict] = []
    for line in item.get("grades_and_specs", []):
        match = _RANGE_RE.match(line)
        if match:
            columns = _columns(match.group("cols"))
            rows, notes = [], []
            for part in _split_top(match.group("body"), ";"):
                row = _spec_row(part, len(columns))
                (rows if row else notes).append(row or part)
            if rows:
                blocks.append(
                    {
                        "kind": "table",
                        "title": match.group("title").strip() or None,
                        "columns": columns,
                        "rows": rows,
                        "notes": notes,
                    }
                )
                continue
        i = _find_top(line, ":")
        if 0 < i <= 60:
            items = _split_top(line[i + 1 :], ";")
            blocks.append({"kind": "list", "label": line[:i].strip(), "items": items})
        else:
            blocks.append({"kind": "list", "label": None, "items": _split_top(line, ";")})
    return blocks


# --- uses --------------------------------------------------------------------------


def parse_uses(item: dict) -> list[dict]:
    """"Food (roti, khichdi) - Rajasthan, Gujarat" -> title + detail, never a cut-off fragment."""
    rows = []
    for line in item.get("uses", []):
        title, detail = line, None
        j = _find_top(line, _DASH)
        if j > 0:
            title, detail = line[:j].strip(), line[j + 1 :].strip()
        if len(title) > 46 and detail is None:
            rows.append({"title": None, "detail": line})
            continue
        rows.append({"title": title, "detail": detail})
    return rows
