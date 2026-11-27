#!/usr/bin/env python3
"""Generates the static MandiVista visual prototype (design-prototype/*.html).

ISOLATED from the production app: pure HTML/CSS, no Expo, no API calls.
All figures are REPRESENTATIVE sample data for visual review only.
Run:  python3 design-prototype/build.py
"""
import random
from pathlib import Path

OUT = Path(__file__).parent

# ------------------------------------------------------------------ icons (Feather paths)
ICONS = {
 "home": '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
 "users": '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
 "bar": '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
 "feather": '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
 "user": '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 "bell": '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
 "search": '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
 "sliders": '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
 "star": '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
 "chev": '<polyline points="9 18 15 12 9 6"/>',
 "back": '<polyline points="15 18 9 12 15 6"/>',
 "up": '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
 "down": '<line x1="7" y1="7" x2="17" y2="17"/><polyline points="17 7 17 17 7 17"/>',
 "phone": '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
 "pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
 "check": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
 "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
 "bookmark": '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
 "trend": '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
 "info": '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
 "card": '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
 "globe": '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
 "help": '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
 "lock": '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
 "logout": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
 "zap": '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
 "activity": '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
 "brief": '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
 "box": '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
 "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
 "plus": '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
 "file": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
 "layers": '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
 "settings": '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
}

def ic(name, cls=""):
    return f'<svg class="i {cls}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>'

# ------------------------------------------------------------------ sample data (REPRESENTATIVE ONLY)
COMM = [
 # key, name, hindi, price, pct, arrivals(qtl), market, thumb class, category
 ("coriander", "Coriander", "धनिया", 7450, 1.8, "2,340", "Kota", "t-coriander", "Spices"),
 ("cumin", "Cumin", "जीरा", 26800, -0.9, "1,120", "Unjha", "t-cumin", "Spices"),
 ("turmeric", "Turmeric", "हल्दी", 14250, 0.6, "860", "Nizamabad", "t-turmeric", "Spices"),
 ("mustard", "Mustard Seed", "सरसों", 5820, 2.4, "5,410", "Jaipur", "t-mustard", "Oilseeds"),
 ("wheat", "Wheat", "गेहूं", 2540, -0.4, "18,200", "Indore", "t-wheat", "Cereals"),
 ("soybean", "Soybean", "सोयाबीन", 4610, 1.1, "9,870", "Indore", "t-soy", "Oilseeds"),
 ("maize", "Maize", "मक्का", 2210, -1.3, "7,640", "Davangere", "t-maize", "Cereals"),
 ("chana", "Chana", "चना", 5980, 0.2, "4,120", "Akola", "t-chana", "Pulses"),
]
C = {c[0]: c for c in COMM}

def series(key, n=24, end=None, vol=0.012, drift=0.0):
    r = random.Random(key)
    end = end or C[key][3]
    v, out = 1.0, []
    for _ in range(n):
        v *= 1 + r.uniform(-vol, vol) + drift
        out.append(v)
    scale = end / out[-1]
    return [round(x * scale, 1) for x in out]

def money(x):
    s = f"{int(round(x)):,}"
    # Indian grouping
    n = int(round(x)); d = str(n)
    if len(d) > 3:
        head, tail = d[:-3], d[-3:]
        parts = []
        while len(head) > 2: parts.insert(0, head[-2:]); head = head[:-2]
        if head: parts.insert(0, head)
        d = ",".join(parts) + "," + tail
    return "₹" + d

def pill(pct, dark=False):
    cls = "up" if pct > 0 else "down" if pct < 0 else "flat"
    glyph = ic("up", "s14") if pct > 0 else ic("down", "s14") if pct < 0 else ""
    sign = "+" if pct > 0 else "−" if pct < 0 else ""
    extra = " on-dark" if dark else ""
    return f'<span class="pill {cls}{extra} num">{glyph}{sign}{abs(pct):.1f}%</span>'

# ------------------------------------------------------------------ svg charts
def smooth(points):
    if len(points) < 3:
        return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in points)
    d = f"M{points[0][0]:.1f},{points[0][1]:.1f}"
    for i in range(len(points) - 1):
        p0 = points[i - 1] if i else points[i]
        p1, p2 = points[i], points[i + 1]
        p3 = points[i + 2] if i + 2 < len(points) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d

def sparkline(vals, w=140, h=30, dot=True, uid="s"):
    lo, hi = min(vals), max(vals); rng = (hi - lo) or 1
    pts = [(i * (w - 6) / (len(vals) - 1) + 3, h - 4 - (v - lo) / rng * (h - 8)) for i, v in enumerate(vals)]
    d = smooth(pts)
    end = f'<circle cx="{pts[-1][0]:.1f}" cy="{pts[-1][1]:.1f}" r="3" fill="#22A06B" stroke="#fff" stroke-width="1.5"/>' if dot else ""
    return (f'<svg class="spark" viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true">'
            f'<path d="{d}" fill="none" stroke="#22A06B" stroke-width="1.9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>{end}</svg>')

def mini(vals):
    return sparkline(vals, 72, 26, dot=False).replace('class="spark"', 'class="mini"')

def chart(vals, w=358, h=190, uid="c", scrub=None, forecast=None, labels=None, unit_fmt=money):
    """Area/line price chart. scrub=index shows the press-and-hold tooltip.
    forecast=list of values appended as dashed gold outlook (direction only)."""
    pad_l, pad_r, pad_t, pad_b = 6, 46, (74 if scrub is not None else 14), 24
    allv = vals + (forecast or [])
    lo, hi = min(allv), max(allv); mid = (lo + hi) / 2; span = max(hi - lo, mid * 0.06) * 1.12; lo, hi = mid - span / 2, mid + span / 2
    n_total = len(vals) + (len(forecast) if forecast else 0)
    X = lambda i: pad_l + i * (w - pad_l - pad_r) / (n_total - 1)
    Y = lambda v: pad_t + (1 - (v - lo) / span) * (h - pad_t - pad_b)
    pts = [(X(i), Y(v)) for i, v in enumerate(vals)]
    line = smooth(pts)
    area = line + f" L{pts[-1][0]:.1f},{h - pad_b} L{pts[0][0]:.1f},{h - pad_b} Z"
    grid = ""
    for k in range(4):
        v = lo + span * (k + .5) / 4
        y = Y(v)
        grid += f'<line x1="{pad_l}" x2="{w - pad_r + 4}" y1="{y:.1f}" y2="{y:.1f}" stroke="#E2E8F0" stroke-width="1"/>'
        grid += f'<text x="{w - pad_r + 8}" y="{y + 3.5:.1f}">{unit_fmt(v).replace("₹","")}</text>'
    xs = ""
    labels = labels or ["", "", "", "", ""]
    for k, lab in enumerate(labels):
        x = pad_l + k * (w - pad_l - pad_r) / (len(labels) - 1)
        anchor = "start" if k == 0 else "end" if k == len(labels) - 1 else "middle"
        xs += f'<text x="{x:.1f}" y="{h - 6}" text-anchor="{anchor}">{lab}</text>'
    extra = ""
    if forecast:
        fpts = [pts[-1]] + [(X(len(vals) + i), Y(v)) for i, v in enumerate(forecast)]
        extra += f'<path d="{smooth(fpts)}" fill="none" stroke="#D4A017" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"/>'
        extra += f'<circle cx="{fpts[-1][0]:.1f}" cy="{fpts[-1][1]:.1f}" r="4" fill="#D4A017" stroke="#fff" stroke-width="2"/>'
    last = pts[-1]
    marker = f'<circle cx="{last[0]:.1f}" cy="{last[1]:.1f}" r="4.5" fill="#22A06B" stroke="#fff" stroke-width="2.5"/>' if not scrub else ""
    tip = ""
    if scrub is not None:
        sx, sy = pts[scrub]
        bw, bh = 148, 58
        bx = min(max(sx - bw / 2, 2), w - bw - 2)
        tip = (f'<line x1="{sx:.1f}" x2="{sx:.1f}" y1="{pad_t}" y2="{h - pad_b}" stroke="#0B1F3A" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 3"/>'
               f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="5" fill="#22A06B" stroke="#fff" stroke-width="2.5"/>'
               f'<g><rect x="{bx:.1f}" y="2" width="{bw}" height="{bh}" rx="10" fill="#0B1F3A"/>'
               f'<text x="{bx + 10:.1f}" y="19" style="fill:#fff;font-weight:700;font-size:11px">12 Nov · Kota</text>'
               f'<text x="{bx + 10:.1f}" y="36" style="fill:#fff;font-weight:800;font-size:14px">{unit_fmt(vals[scrub])} /qtl</text>'
               f'<text x="{bx + 10:.1f}" y="51" style="fill:rgba(255,255,255,.75);font-size:10px">Min {unit_fmt(vals[scrub] * .985)} · Max {unit_fmt(vals[scrub] * 1.02)}</text></g>')
    return (f'<svg class="chart" viewBox="0 0 {w} {h}" role="img" aria-label="Price chart">'
            f'<defs><linearGradient id="g{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22A06B" stop-opacity=".24"/><stop offset="1" stop-color="#22A06B" stop-opacity="0"/></linearGradient></defs>'
            f'{grid}<path d="{area}" fill="url(#g{uid})"/><path d="{line}" fill="none" stroke="#22A06B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
            f'{extra}{marker}{tip}{xs}</svg>')

def bars(vals, w=358, h=120, today=-1):
    mx = max(vals); bw = (w - 8) / len(vals) - 4
    out = ""
    for i, v in enumerate(vals):
        bh = v / mx * (h - 26)
        x = 4 + i * (bw + 4); y = h - 18 - bh
        solid = (i == len(vals) + today) if today < 0 else i == today
        out += f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{bh:.1f}" rx="4" fill="#22A06B" fill-opacity="{1 if solid else .45}"/>'
    return f'<svg class="chart" viewBox="0 0 {w} {h}" role="img" aria-label="Arrivals chart">{out}</svg>'

# ------------------------------------------------------------------ layout pieces
LOGO = '<img class="brand" src="../frontend/assets/images/brand-wordmark.png" alt="MandiVista">'

def header(initials="RS", unread=True):
    dot = '<i class="dot"></i>' if unread else ""
    return (f'<header class="hdr">{LOGO}<div class="right">'
            f'<button class="ibtn" aria-label="Notifications">{ic("bell")}{dot}</button>'
            f'<div class="avatar" aria-label="Account">{initials}</div></div></header>')

def detail_header(title, right=""):
    return (f'<header class="hdr detail"><button class="ibtn" aria-label="Back">{ic("back")}</button>'
            f'<div class="t">{title}</div>{right}</header>')

def tabbar(active):
    tabs = [("home", "Home", "home"), ("connect", "Connect", "users"), ("market", "Market", "bar"),
            ("commodities", "Commodities", "feather"), ("profile", "Profile", "user")]
    out = ""
    for key, label, icon in tabs:
        on = " on" if key == active else ""
        cur = ' aria-current="page"' if key == active else ""
        out += f'<a class="tab{on}" href="{key}.html"{cur}><span class="ic">{ic(icon, "s22")}</span>{label}</a>'
    return f'<nav class="tabbar" aria-label="Primary">{out}</nav>'

def page(title, body, active, head=None):
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MandiVista prototype — {title}</title>
<link rel="stylesheet" href="app.css"></head>
<body><div class="app">
{head if head is not None else header()}
{body}
{tabbar(active)}
</div></body></html>'''
    return html

def thumb(key, cls=""):
    return f'<span class="thumb {cls} {C[key][7]}" aria-hidden="true"></span>'

def snap(key):
    _, name, hi, price, pct, arr, mkt, *_ = C[key]
    drift = .003 if pct > 0 else -.003
    return (f'<a class="card tap snap" href="commodity-details.html">'
            f'<div class="top">{thumb(key, "s36")}<div><div class="name">{name}</div><div class="mkt">{mkt}</div></div></div>'
            f'<div class="price num">{money(price)}<small>/qtl</small></div>'
            f'<div class="row">{pill(pct)}</div>'
            f'{sparkline(series(key, drift=drift), uid=key)}'
            f'<div class="arr num">Arrivals {arr} qtl</div></a>')

def crow(key, star=False, spark=True):
    _, name, hi, price, pct, arr, mkt, *_ = C[key]
    drift = .003 if pct > 0 else -.003
    st = f'<button class="star{" on" if star else ""}" aria-label="Toggle watchlist">{ic("star")}</button>'
    return (f'<a class="row-i" href="commodity-details.html">{thumb(key)}'
            f'<div class="grow"><div class="nm">{name}</div><div class="cp">{mkt}</div></div>'
            f'{mini(series(key, drift=drift)) if spark else ""}'
            f'<div class="pr"><b class="num">{money(price)}</b>{pill(pct)}</div>{st}</a>')

def sec(title, link=None, inner=""):
    l = f'<a class="link" href="#">{link}{ic("chev", "s16")}</a>' if link else ""
    return f'<section class="sec"><div class="sec-h"><h2>{title}</h2>{l}</div>{inner}</section>'

# ------------------------------------------------------------------ screens
def home():
    pulse = f'''<section class="hero" aria-label="Market Pulse">
<div class="eyebrow">{ic("activity", "s16")} MARKET PULSE · 10:42 AM</div>
<h2>Spices firm, grains soft — 62% of tracked prices are up today</h2>
<div class="stats">
<div class="stat"><b class="num">5</b><span>Watchlist up</span></div>
<div class="stat"><b class="num">2</b><span>Watchlist down</span></div>
<div class="stat"><b class="num">4</b><span>Key updates</span></div>
<div class="stat"><b class="num">62%</b><span>Market positive</span></div></div>
<div class="cta"><span class="pill on-dark">{ic("trend", "s14")}&nbsp;Outlook: Bullish</span><a href="market.html">View Market {ic("chev", "s16")}</a></div></section>'''
    snaps = '<div class="rail">' + "".join(snap(k) for k in ("coriander", "cumin", "turmeric", "mustard")) + '</div>'
    summary = f'''<div class="card"><p class="brief">Coriander and mustard led gains on lower arrivals at Kota and Jaipur, while maize slipped as fresh stock reached Davangere. Cumin eased after a strong week.</p>
<div class="prov">{ic("info", "s14")} Derived from 1,080 observations · 6 mandis</div></div>'''
    def mv(kind, key):
        _, name, hi, price, pct, *_ = C[key]
        lbl = ("Top gainer", "up") if kind == "g" else ("Top loser", "down")
        return (f'<a class="card tap mover {kind}"><div class="lbl">{ic(lbl[1], "s14")}{lbl[0]}</div>'
                f'<div class="nm">{thumb(key, "s36")}{name}</div><div class="pr num">{money(price)}</div>{pill(pct)}</a>')
    movers = f'<div class="two">{mv("g", "mustard")}{mv("l", "maize")}</div>'
    updates = f'''<div class="stack">
<div class="card insight"><span class="well">{ic("trend")}</span><div><h3>Mustard demand lifts Jaipur bids</h3><p>Modal price up 2.4% on 5,410 qtl arrivals.</p></div></div>
<div class="card insight"><span class="well gold">{ic("bell")}</span><div><h3>2 of your price alerts are close</h3><p>Coriander is within ₹50 of your ₹7,500 target.</p></div></div></div>'''
    explore = f'<div class="card list">{crow("wheat", spark=True)}{crow("soybean")}{crow("chana")}</div>'
    body = f'''<main>
<div class="title-row"><div><h1>Good morning, Ramesh</h1><div class="sub">Tuesday, 18 November · Prices per quintal</div></div></div>
{pulse}
{sec("Market Snapshot", "Watchlist", snaps)}
{sec("Market Summary", "Full summary", summary)}
{sec("Top Gainers &amp; Losers", None, movers)}
{sec("Important Updates", None, updates)}
{sec("Explore Commodities", "See all", explore)}
</main>'''
    return page("Home", body, "home")

def market():
    k = "coriander"
    vals = series(k, 30, drift=.0025)
    pulse = f'''<section class="hero"><div class="eyebrow">{ic("activity", "s16")} MARKET PULSE</div>
<h2>Your watchlist is up 1.1% on average today</h2>
<div class="cta" style="margin-top:6px"><span class="pill on-dark">{ic("trend", "s14")}&nbsp;Outlook: Bullish</span><span class="sub" style="color:rgba(255,255,255,.8)">7 commodities tracked</span></div></section>'''
    def mv(kind, key):
        _, name, hi, price, pct, *_ = C[key]
        lbl = ("Top gainer", "up") if kind == "g" else ("Top loser", "down")
        return (f'<a class="card tap mover {kind}"><div class="lbl">{ic(lbl[1], "s14")}{lbl[0]}</div>'
                f'<div class="nm">{thumb(key, "s36")}{name}</div><div class="pr num">{money(price)}</div>{pill(pct)}</a>')
    ins = f'''<div class="card"><div class="seg" role="tablist"><button class="on">7-day trend</button><button>Arrivals</button></div>
<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:flex-end"><div><div class="sub">Coriander · Kota</div><div class="num" style="font-size:22px;font-weight:800;line-height:28px">{money(7450)}<span class="sub"> /qtl</span></div></div><span class="pill warn">{ic("trend", "s14")}&nbsp;Bullish</span></div>
<div style="margin-top:8px">{chart(series('coriander', 7, drift=.004, vol=.004), h=150, uid="m", labels=["Tue","Thu","Sat","Mon","Today"])}</div>
<div class="grid2" style="margin-top:12px"><div class="tile card" style="background:var(--canvas)"><div class="k">Arrivals today</div><div class="v num">2,340 qtl</div><div class="d down-t num">▼ 6% vs yesterday</div></div>
<div class="tile card" style="background:var(--canvas)"><div class="k">Arrivals yesterday</div><div class="v num">2,490 qtl</div><div class="d" style="color:var(--ink-soft)">Kota · 6 mandis</div></div></div></div>'''
    def news(t, src, when, cls):
        return (f'<a class="row-i" href="#"><span class="thumb {cls}"></span><div class="grow"><div class="nm" style="white-space:normal;line-height:19px;font-size:14px">{t}</div>'
                f'<div class="cp">{src} · {when}</div></div><button class="star" aria-label="Save">{ic("bookmark")}</button></a>')
    newsl = f'<div class="card list">{news("Coriander arrivals thin as Rajasthan harvest tapers", "MandiVista Desk", "2h ago", "t-coriander")}{news("Cumin export enquiries pick up ahead of festive demand", "MandiVista Desk", "5h ago", "t-cumin")}{news("Soybean crushers cautious despite firm meal rates", "MandiVista Desk", "Yesterday", "t-soy")}</div>'
    body = f'''<main>
<div class="title-row"><div><h1>Market</h1><div class="sub">Updated 10:42 AM · 6 mandis reporting</div></div><button class="ibtn" aria-label="Filter">{ic("sliders")}</button></div>
{pulse}
{sec("Gainer &amp; Loser", None, f'<div class="two">{mv("g", "mustard")}{mv("l", "maize")}</div>')}
{sec("Market Insights", None, ins)}
{sec("Market Summary", None, '<div class="card"><p class="brief">Broad-based firmness in spices on lower arrivals; cereals soft on fresh stock. Oilseeds mixed with mustard leading.</p><div class="prov">'+ic("info","s14")+' Based on stored observations · 10:42 AM</div></div>')}
{sec("Market News", "View all", newsl)}
</main>'''
    return page("Market", body, "market")

def commodities():
    watch = ""
    for k in ("coriander", "cumin", "turmeric"):
        _, name, hi, price, pct, *_ = C[k]
        watch += (f'<a class="card tap" style="width:136px;flex:none;padding:12px;scroll-snap-align:start" href="commodity-details.html"><div style="display:flex;gap:8px;align-items:center">{thumb(k, "s36")}'
                  f'<b style="font-size:14px">{name}</b></div><div class="num" style="font-weight:800;font-size:17px;margin-top:10px">{money(price)}</div><div style="margin-top:4px">{pill(pct)}</div></a>')
    chips = ["All", "Spices", "Cereals", "Oilseeds", "Pulses"]
    cnts = [18, 6, 4, 4, 4]
    chip_html = "".join(f'<span class="chip{" on" if i == 0 else ""}">{c} <small>{n}</small></span>' for i, (c, n) in enumerate(zip(chips, cnts)))
    rows = "".join(crow(k, star=(k in ("coriander", "cumin", "turmeric", "mustard"))) for k, *_ in COMM)
    body = f'''<main>
<div class="title-row"><div><h1>Commodities</h1><div class="sub">18 commodities · prices per quintal</div></div></div>
<div class="search"><div class="field">{ic("search")}<span>Search dhaniya, jeera, wheat…</span></div><button class="fbtn" aria-label="Filters">{ic("sliders")}</button></div>
<div class="sticky-chips"><div class="chips">{chip_html}</div></div>
{sec("My Watchlist", "Manage", f'<div class="rail">{watch}</div>')}
{sec("All Commodities", None, f'<div class="card list">{rows}</div>')}
<section class="sec"><div class="promo"><span class="well gold">{ic("zap")}</span><div><b>Unlock full AI analysis</b><p>Start a free 7-day Pro trial. No payment method needed.</p></div></div></section>
</main>'''
    return page("Commodities", body, "commodities")

def commodity_details():
    k = "coriander"; vals = series(k, 40, drift=.002, vol=.0075)
    hero = f'''<div class="card price-hero"><div class="nm">{thumb(k)}<div><div style="font-weight:700;font-size:17px;line-height:22px">Coriander <span class="sub" style="font-size:13px">· धनिया</span></div><div class="sub">Reference market: Kota, Rajasthan</div></div></div>
<div class="big num">{money(7450)}<small>/ quintal</small></div>
<div style="display:flex;gap:8px;align-items:center;margin-top:8px">{pill(1.8)}<span class="sub num">+₹132 today · Updated 10:42 AM</span></div>
<div style="margin-top:16px">{chart(vals, h=250, uid="d", scrub=29, labels=["14 Oct","28 Oct","12 Nov","","Today"])}</div>
<div class="periods" role="tablist"><button>7D</button><button class="on">1M</button><button>3M</button><button>1Y</button><button>ALL</button></div>
<div class="seg" style="margin-top:10px"><button class="on">Price</button><button>Arrivals</button></div></div>'''
    stats = f'''<div class="grid2">
<div class="card tile"><div class="k">Day high / low</div><div class="v num">₹7,520 / ₹7,310</div><div class="band"><i style="left:12%;right:10%"></i><b style="left:72%"></b></div></div>
<div class="card tile"><div class="k">Previous close</div><div class="v num">₹7,318</div><div class="d up-t num">+₹132</div></div>
<div class="card tile"><div class="k">Arrivals today</div><div class="v num">2,340 qtl</div><div class="d down-t num">▼ 6% vs yesterday</div></div>
<div class="card tile"><div class="k">Reporting mandis</div><div class="v num">6</div><div class="d" style="color:var(--ink-soft)">42 observations</div></div></div>'''
    mandis = ""
    for n, p, a, c in (("Kota", 7450, "2,340", 1.8), ("Ramganj Mandi", 7390, "1,120", 1.2), ("Guna", 7280, "860", -0.3)):
        mandis += (f'<a class="row-i" href="#"><div class="grow"><div class="nm">{n}</div><div class="cp num">Arrivals {a} qtl</div></div>'
                   f'<div class="pr"><b class="num">{money(p)}</b>{pill(c)}</div></a>')
    grades = '<div class="chips"><span class="chip on">Eagle</span><span class="chip">Badami</span><span class="chip">Scooter</span><span class="chip">Double Parrot</span></div>'
    cta = f'<div class="cta-bar"><button class="btn outline">{ic("star")}Watchlist</button><button class="btn primary">{ic("bell")}Set price alert</button></div>'
    body = f'''<main>
{hero}
{sec("Today at a glance", None, stats)}
{sec("Major Mandi Prices", "View all", f'<div class="card list">{mandis}</div>')}
{sec("Grades", None, grades)}
<section class="sec"><a class="card tap insight" href="ai-analysis.html"><span class="well">{ic("zap")}</span><div style="flex:1"><h3>AI Market Analysis</h3><p>Momentum, supply and price position for Coriander.</p></div>{ic("chev")}</a></section>
<section class="sec"><div class="card" style="background:var(--canvas)"><div class="note">{ic("info", "s16")}<span>Export snapshot is not available yet — no licensed DGCI&amp;S / TRADESTAT feed is connected. No figures are estimated.</span></div></div></section>
{cta}
</main>'''
    return page("Commodity Details", body, "commodities", head=detail_header("Coriander", f'<button class="ibtn" aria-label="Share">{ic("bookmark")}</button>'))

def connect():
    def biz(ini, name, types, city, mutual, verified=True, trusted=False, featured=False, gold=False):
        badge = f'<span class="pill trusted">{ic("shield", "s14")}&nbsp;Trusted</span>' if trusted else (f'<span class="pill verified">{ic("check", "s14")}&nbsp;Verified</span>' if verified else '<span class="pill flat">Pending</span>')
        tags = "".join(f'<span class="tag">{t}</span>' for t in types)
        feat = '<div class="feat-label">Featured</div>' if featured else ""
        return (f'<a class="card tap biz" href="#"><span class="ini{" gold" if gold else ""}">{ini}</span><div style="flex:1;min-width:0">{feat}<div class="nm">{name}</div>'
                f'<div class="meta">{ic("pin", "s14")}{city}</div><div class="tags">{badge}{tags}</div>'
                f'<div class="mut">{ic("users", "s14")}{mutual} mutual contacts</div></div><span class="chev">{ic("chev")}</span></a>')
    types = [("Trader", "brief", 412), ("Exporter", "globe", 187), ("Importer", "box", 64), ("Broker", "users", 133), ("Processor", "layers", 91), ("Warehouse", "home", 58)]
    tp = "".join(f'<a class="type" href="#"><span class="well">{ic(i)}</span><b>{n}</b><span class="num">{c}</span></a>' for n, i, c in types)
    chips = '<span class="chip on">All</span><span class="chip">Verified only</span><span class="chip">Gujarat</span><span class="chip">Rajasthan</span><span class="chip">Coriander</span><span class="chip">Cumin</span>'
    rec = "".join([
        biz("SG", "Shree Ganesh Agro Exports", ["Exporter", "Trader"], "Unjha, Gujarat", 4, trusted=True),
        biz("KM", "Kota Masala Traders", ["Trader"], "Kota, Rajasthan", 2),
        biz("AS", "Annapurna Spice Processors", ["Processor"], "Guntur, Andhra Pradesh", 0),
    ])
    feat = biz("RC", "Rajputana Commodities Pvt Ltd", ["Broker", "Trader"], "Jaipur, Rajasthan", 1, featured=True, gold=True)
    body = f'''<main>
<div class="title-row" style="padding-bottom:10px"><h1 style="font-size:22px;line-height:28px">Connect</h1></div>
<div class="sticky-chips" style="top:60px"><div class="search" style="padding-right:var(--gutter)"><div class="field">{ic("search")}<span>Search trader, city or commodity</span></div><button class="fbtn" aria-label="Filters">{ic("sliders")}</button></div>
<div class="chips" style="margin-top:10px">{chips}</div></div>
{sec("Find by Business Type", None, f'<div class="types">{tp}</div>')}
{sec("Recommended for you", "See all", f'<div class="stack">{rec}</div>')}
{sec("Featured", None, f'<div class="stack">{feat}<div class="note" style="padding:0 4px">{ic("info", "s14")}<span>Featured businesses are paid placements, shown only when relevant and always below Recommended.</span></div></div>')}
</main>'''
    return page("Connect", body, "connect")

def profile():
    ident = f'''<div class="card"><div class="ident"><div class="avatar">RS</div><div style="flex:1;min-width:0"><div class="nm">Ramesh Sharma</div><div class="bz">Sharma Agro Traders · Kota, Rajasthan</div>
<div class="num sub" style="margin-top:2px">+91 98••• ••321</div>
<div class="pills"><span class="pill warn">{ic("clock", "s14")}&nbsp;Pending verification</span></div></div></div></div>'''
    plan = f'''<div class="card plan" style="display:flex;gap:12px;align-items:center"><div style="flex:1"><h3>Free plan</h3><p>3 contacts a day · <span style="white-space:nowrap">7-day</span> Pro trial available</p></div><button class="btn gold sm">Start trial</button></div>'''
    qa = ""
    for n, i, c in (("Watchlist", "star", 4), ("Price Alerts", "bell", 2), ("Saved Traders", "bookmark", 7), ("Mutual Contacts", "users", 12)):
        qa += f'<a class="card tap" href="#"><span class="well">{ic(i)}</span><span class="cnt num">{c}</span><b>{n}</b></a>'
    qa = f'<div class="qa">{qa}</div>'
    def grp(rows):
        out = ""
        for icn, lab, val, gold in rows:
            out += f'<a class="row-s" href="#"><span class="well{" gold" if gold else ""}">{ic(icn)}</span><span class="l">{lab}</span><span class="v">{val}</span><span class="chev">{ic("chev")}</span></a>'
        return f'<div class="card list" style="padding:0">{out}</div>'
    acct = grp([("user", "Personal information", "", False), ("brief", "Business information", "", False), ("card", "Plans &amp; billing", "Free", True), ("shield", "Privacy &amp; contacts", "", False)])
    app = grp([("globe", "Language", "English", False), ("settings", "Preferences", "", False), ("bell", "Notifications", "", False)])
    sup = grp([("help", "Help &amp; support", "", False), ("lock", "Admin Panel", "", False)])
    body = f'''<main>
<div class="title-row"><h1>Profile</h1></div>
{ident}
<section class="sec" style="margin-top:12px">{plan}</section>
{sec("Quick access", None, qa)}
<div class="grp-t">Account</div>{acct}
<div class="grp-t">App settings</div>{app}
<div class="grp-t">Support</div>{sup}
<section class="sec"><button class="btn outline" style="width:100%">{ic("logout")}Sign out</button></section>
</main>'''
    return page("Profile", body, "profile")

def analysis():
    k = "coriander"; vals = series(k, 36, drift=.002, vol=.0075)
    last = vals[-1]
    forecast = [last * (1 + 0.0035 * i) for i in range(1, 9)]
    summ = f'''<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="display:flex;gap:10px;align-items:center">{thumb(k, "s40")}<div><b style="font-size:16px">Coriander</b><div class="sub">Reference market: Kota</div></div></div><span class="pill warn">{ic("trend", "s14")}&nbsp;Bullish</span></div>
<p class="brief" style="margin-top:14px">Prices have moved up steadily over the past two weeks while arrivals eased. Today's modal price sits in the upper part of the 45-day range. Supply is the main factor to watch.</p>
<div class="prov">{ic("info", "s14")}<span class="num">45 observations · 6 mandis · 10:42 AM</span></div></div>'''
    def factor(title, signal, cls, text, ev=None):
        evh = f'<div class="ev num">{ev}</div>' if ev else ""
        return f'<div class="card factor"><div class="top"><h3>{title}</h3><span class="pill {cls}">{signal}</span></div><p>{text}</p>{evh}</div>'
    factors = "".join([
        factor("Price momentum", "Bullish", "up", "Short-term average is above the 20-day average.", "5-day avg ₹7,390 vs 20-day ₹7,215 (+2.4%)"),
        factor("Price position", "Neutral", "warn", "Today's price is in the upper half of the observed range.", "Range ₹6,980 – ₹7,520"),
        factor("Arrivals / supply", "Bullish", "up", "Arrivals are below the recent average, which supports prices.", "Today 2,340 qtl · avg 2,780 qtl"),
        factor("Demand", "Unavailable", "na", "Source not connected. No estimate is shown."),
        factor("Weather &amp; policy", "Unavailable", "na", "Source not connected. No estimate is shown."),
    ])
    outlook = f'''<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><div class="sub">Direction over the next weeks</div><div style="font-size:19px;font-weight:800;line-height:26px;margin-top:2px">Firm to higher</div></div><span class="pill warn">{ic("trend", "s14")}&nbsp;Bullish</span></div>
<div style="margin-top:12px">{chart(vals, h=170, uid="a", forecast=forecast, labels=["45d ago","","","Today","Outlook"])}</div>
<div class="legend"><span><i></i>Observed</span><span><i class="dash"></i>Outlook (direction only)</span></div>
<div class="prov">{ic("info", "s14")}<span class="num">Observed range ₹6,980 – ₹7,520 · 45 days of history</span></div></div>'''
    watch = '<ul class="watch"><li><span class="n">1</span>Arrival volumes at Kota over the next 7 days</li><li><span class="n">2</span>Whether the price holds above ₹7,400</li><li><span class="n">3</span>Export enquiries once a data source is connected</li></ul>'
    body = f'''<main>
{summ}
{sec("Key factors", None, f'<div class="stack">{factors}</div>')}
{sec("Outlook", None, outlook)}
{sec("What to watch next", None, f'<div class="card" style="padding:4px 16px">{watch}</div>')}
<div class="disc">{ic("info", "s16")}<span>Market information, not investment advice. Outlook shows direction only — no target prices or accuracy claims.</span></div>
</main>'''
    return page("AI Market Analysis", body, "commodities", head=detail_header("AI Market Analysis"))

SCREENS = [
 ("home", "Home Dashboard", home), ("market", "Market Dashboard", market), ("commodities", "Commodities", commodities),
 ("commodity-details", "Commodity Details", commodity_details), ("connect", "Connect", connect),
 ("profile", "Profile", profile), ("ai-analysis", "AI Market Analysis", analysis),
]

def index():
    items = "".join(f'<li><a href="{s}.html"><b>{t}</b><span>{s}.html</span></a></li>' for s, t, _ in SCREENS)
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>MandiVista design prototype</title><link rel="stylesheet" href="app.css">
<style>ul{{list-style:none;display:grid;gap:10px;margin-top:16px}}li a{{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;min-height:56px}}li span{{color:var(--ink-soft);font-size:12px}}</style></head>
<body><div class="app"><main style="padding-top:32px"><h1>MandiVista — visual prototype</h1>
<p class="sub" style="margin-top:6px;font-size:13px;line-height:19px">Isolated static prototype of the proposed design system. Representative sample data only — not connected to the app or its API.</p>
<ul>{items}</ul></main></div></body></html>'''

if __name__ == "__main__":
    for slug, title, fn in SCREENS:
        (OUT / f"{slug}.html").write_text(fn(), encoding="utf-8")
    (OUT / "index.html").write_text(index(), encoding="utf-8")
    print("built", len(SCREENS) + 1, "files")
