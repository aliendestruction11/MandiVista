#!/usr/bin/env python3
"""Animate a MandiVista Reel to MP4 (local, free, no paid API).

Usage: animate_reel.py spec.json out.mp4
Renders 1080x1920 @30fps with PIL, pipes raw frames to ffmpeg/libx264.
Illustrations are drawn here as flat vector cartoons - nothing is AI-generated.
Respects the Reel safe zone: content stays inside y 260..1400, x 80..850.
"""
import json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
SAFE_T, SAFE_B, SAFE_L, SAFE_R = 260, 1400, 80, 850
GREEN, GOLD, NAVY, SURF = "#0F6B3A", "#D4A017", "#0B1F3A", "#F8FAFC"
UP, MUTED, WHITE, PALE = "#22A06B", "#64748B", "#FFFFFF", "#CBD5E1"
BOLD = ["/usr/share/fonts/truetype/plus-jakarta-sans/PlusJakartaSans-Bold.ttf",
        "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
REG = ["/usr/share/fonts/opentype/inter/Inter-Regular.otf",
       "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
_fc = {}
def font(sz, bold=True):
    k = (sz, bold)
    if k not in _fc:
        for p in (BOLD if bold else REG):
            if os.path.exists(p):
                _fc[k] = ImageFont.truetype(p, sz); break
        else:
            _fc[k] = ImageFont.load_default()
    return _fc[k]

def ease(t):           return 1 - (1 - max(0.0, min(1.0, t))) ** 3
def pop(t):            # slight overshoot
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3 * math.cos(t * 3.0)
def stagger(lt, i, step=0.18, dur=0.5): return ease((lt - i * step) / dur)

def mix(c1, c2, a):
    f = lambda c: tuple(int(c[i:i+2], 16) for i in (1, 3, 5))
    a = max(0.0, min(1.0, a)); x, y = f(c1), f(c2)
    return tuple(int(x[i] + (y[i] - x[i]) * a) for i in range(3))

def wrap(d, t, f, w):
    out, line = [], ""
    for word in t.split():
        c = (line + " " + word).strip()
        if d.textlength(c, font=f) <= w: line = c
        else:
            if line: out.append(line)
            line = word
    if line: out.append(line)
    return out

def text(d, xy, t, f, fill, w=SAFE_R - SAFE_L, gap=16, a=1.0, bg=SURF):
    x, y = xy
    col = mix(bg, fill, a)
    for l in wrap(d, t, f, w):
        d.text((x, y), l, font=f, fill=col); y += f.size + gap
    return y

def commas(n): return f"{int(round(n)):,}"

# ---------- cartoon illustration (drawn here, not generated) ----------
def soy_plant(d, x, base, s, a, bg):
    g, g2 = mix(bg, GREEN, a), mix(bg, UP, a)
    d.line([(x, base), (x, base - 150 * s)], fill=g, width=int(10 * s))
    for i, dy in enumerate((40, 85, 125)):
        w, h = 70 * s, 34 * s
        d.ellipse([x - w, base - dy * s - h, x, base - dy * s + h], fill=g2)
        d.ellipse([x, base - (dy + 20) * s - h, x + w, base - (dy + 20) * s + h], fill=g2)
    for i, dy in enumerate((60, 105)):
        px, py = x + 18 * s, base - dy * s
        d.rounded_rectangle([px, py - 16 * s, px + 96 * s, py + 16 * s], radius=int(16 * s), fill=mix(bg, GOLD, a))
        for k in range(3):
            cx = px + 24 * s + k * 26 * s
            d.ellipse([cx - 9 * s, py - 9 * s, cx + 9 * s, py + 9 * s], fill=mix(bg, "#8B6B10", a))

def arrow(d, x1, x2, y, a, bg, col=NAVY):
    c = mix(bg, col, a)
    d.line([(x1, y), (x2 - 22, y)], fill=c, width=9)
    d.polygon([(x2, y), (x2 - 26, y - 17), (x2 - 26, y + 17)], fill=c)

def mill(d, x, base, s, a, bg, smoke=0.0):
    n, gl = mix(bg, NAVY, a), mix(bg, "#E2E8F0", a)
    bw, bh = 220 * s, 170 * s
    d.rectangle([x, base - bh, x + bw, base], fill=n)
    d.polygon([(x - 14 * s, base - bh), (x + bw + 14 * s, base - bh), (x + bw / 2, base - bh - 60 * s)], fill=mix(bg, GREEN, a))
    d.rectangle([x + bw - 58 * s, base - bh - 110 * s, x + bw - 20 * s, base - bh], fill=n)
    for k in range(3):
        d.rectangle([x + 28 * s + k * 62 * s, base - bh + 48 * s, x + 70 * s + k * 62 * s, base - bh + 100 * s], fill=gl)
    d.rectangle([x + bw / 2 - 30 * s, base - 70 * s, x + bw / 2 + 30 * s, base], fill=gl)
    for k in range(3):                       # rising smoke
        p = (smoke + k / 3.0) % 1.0
        r = (14 + 16 * p) * s
        cy = base - bh - 110 * s - p * 130 * s
        d.ellipse([x + bw - 39 * s - r, cy - r, x + bw - 39 * s + r, cy + r],
                  fill=mix(bg, PALE, a * (1 - p) * 0.9))

def output_jar(d, x, base, s, a, bg, kind, label):
    col = GOLD if kind == "oil" else "#8B6B10"
    c, n = mix(bg, col, a), mix(bg, NAVY, a)
    w, h = 110 * s, 150 * s
    if kind == "oil":
        d.rounded_rectangle([x, base - h, x + w, base], radius=int(22 * s), fill=c)
        d.rectangle([x + w / 2 - 16 * s, base - h - 34 * s, x + w / 2 + 16 * s, base - h], fill=n)
    else:
        d.polygon([(x + 12 * s, base), (x + w - 12 * s, base), (x + w, base - h), (x, base - h)], fill=c)
        d.line([(x + 6 * s, base - h), (x + w - 6 * s, base - h)], fill=n, width=int(10 * s))
    f = font(int(30 * s))
    d.text((x + w / 2 - d.textlength(label, font=f) / 2, base + 16 * s), label, font=f, fill=n)

# ---------- scenes ----------
def sc_countup(d, s, lt, bg):
    a = stagger(lt, 0)
    d.text((SAFE_L, 420), s["label"].upper(), font=font(36), fill=mix(bg, GOLD if bg == NAVY else MUTED, a))
    p = ease(lt / 1.4)
    val = commas(s["value"] * p) + s.get("suffix", "")
    d.text((SAFE_L, 500), val, font=font(168), fill=mix(bg, WHITE if bg == NAVY else NAVY, min(1, lt / .3)))
    text(d, (SAFE_L, 740), s.get("note", ""), font(44, False), PALE if bg == NAVY else NAVY, a=stagger(lt, 3), bg=bg)

def sc_bars(d, s, lt, bg):
    d.text((SAFE_L, 400), s["title"], font=font(58), fill=mix(bg, NAVY, stagger(lt, 0)))
    d.text((SAFE_L, 480), s.get("unit", ""), font=font(34, False), fill=mix(bg, MUTED, stagger(lt, 1)))
    items = s["items"]; mx = max(v for _, v in items) or 1
    y = 580
    for i, (k, v) in enumerate(items):
        a = stagger(lt, 2 + i, step=.3, dur=.7)
        d.text((SAFE_L, y), str(k), font=font(40, False), fill=mix(bg, NAVY, min(1, a * 2)))
        full = (SAFE_R - SAFE_L - 120) * v / mx
        bw = max(6, full * ease((lt - .5 - i * .3) / .9))
        d.rounded_rectangle([SAFE_L, y + 56, SAFE_L + bw, y + 136], radius=8, fill=mix(bg, GREEN, 1))
        lbl = f"{v:g}" if v >= 1 else f"{v*1000:.0f} k t"
        d.text((SAFE_L + bw + 18, y + 72), lbl, font=font(42), fill=mix(bg, NAVY, a))
        y += 190
    cp = pop((lt - 1.9) / .7)
    if cp > 0.01:
        f = font(int(96 * min(1, cp)))
        d.text((SAFE_L, 1010), s.get("callout", ""), font=f, fill=mix(bg, GOLD, min(1, cp)))
        d.text((SAFE_L, 1130), s.get("callout_note", ""), font=font(36, False), fill=mix(bg, MUTED, stagger(lt, 12, .1, .5)))

def sc_cartoon(d, s, lt, bg):
    d.text((SAFE_L, 380), s["title"], font=font(56), fill=mix(bg, NAVY, stagger(lt, 0)))
    tag = font(30)
    tw = d.textlength("ILLUSTRATION", font=tag)
    d.rounded_rectangle([SAFE_L, 455, SAFE_L + tw + 36, 507], radius=10, fill=mix(bg, GOLD, stagger(lt, 1)))
    d.text((SAFE_L + 18, 465), "ILLUSTRATION", font=tag, fill=mix(bg, WHITE, stagger(lt, 1)))
    text(d, (SAFE_L, 540), s.get("note", ""), font(40, False), NAVY, a=stagger(lt, 2), bg=bg)
    base = 1150
    a1, a2, a3 = stagger(lt, 1, .35, .6), stagger(lt, 2, .35, .6), stagger(lt, 3, .35, .6)
    if a1 > .01:
        soy_plant(d, SAFE_L + 70, base, 1.0, a1, bg)
        soy_plant(d, SAFE_L + 180, base, 0.8, a1, bg)
    if a1 > .3: arrow(d, SAFE_L + 300, SAFE_L + 370, base - 110, a1, bg)
    if a2 > .01: mill(d, SAFE_L + 390, base, 0.85, a2, bg, smoke=lt * .45)
    if a3 > .3: arrow(d, SAFE_L + 595, SAFE_L + 650, base - 60, a3, bg)
    if a3 > .01:
        output_jar(d, SAFE_L + 665, base - 85, 0.6, a3, bg, "oil", "OIL")
        output_jar(d, SAFE_L + 665, base + 45, 0.6, a3, bg, "meal", "MEAL")

def sc_percent(d, s, lt, bg):
    d.text((SAFE_L, 400), s["label"].upper(), font=font(36), fill=mix(bg, MUTED, stagger(lt, 0)))
    cx, cy, r = W // 2 - 110, 820, 190
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=mix(bg, "#E2E8F0", 1), width=40)
    p = ease(lt / 1.5)
    if p > .01:
        d.arc([cx - r, cy - r, cx + r, cy + r], -90, -90 + 360 * p * s["value"] / 100, fill=GREEN, width=40)
    v = f"{s['value'] * p:.0f}%"
    f = font(120)
    d.text((cx - d.textlength(v, font=f) / 2, cy - 72), v, font=f, fill=mix(bg, NAVY, min(1, lt / .3)))
    text(d, (SAFE_L, 1090), s.get("note", ""), font(44, False), NAVY, a=stagger(lt, 4), bg=bg)

def sc_timeline(d, s, lt, bg):
    d.text((SAFE_L, 400), s["title"], font=font(58), fill=mix(bg, NAVY, stagger(lt, 0)))
    y0 = 620
    ln = (SAFE_R - SAFE_L) * ease((lt - .2) / .9)
    d.line([(SAFE_L, y0), (SAFE_L + ln, y0)], fill=mix(bg, GOLD, 1), width=8)
    for i, it in enumerate(s["items"]):
        a = pop((lt - .6 - i * .35) / .7)
        if a < .01: continue
        x = SAFE_L + 60 + i * 330
        rr = 26 * min(1, a)
        d.ellipse([x - rr, y0 - rr, x + rr, y0 + rr], fill=mix(bg, GREEN, 1))
        text(d, (x - 50, y0 + 60), it, font(40, False), NAVY, w=300, a=min(1, a), bg=bg)
    text(d, (SAFE_L, 1060), s.get("note", ""), font(40, False), MUTED, a=stagger(lt, 6), bg=bg)

def sc_sources(d, s, lt, bg):
    d.text((SAFE_L, 400), "Sources", font=font(62), fill=mix(bg, WHITE if bg == NAVY else NAVY, stagger(lt, 0)))
    y = 520
    for i, it in enumerate(s["items"]):
        y = text(d, (SAFE_L, y), it, font(36, False), PALE if bg == NAVY else NAVY,
                 a=stagger(lt, 1 + i, .22, .5), bg=bg) + 14
    lp = pop((lt - 1.8) / .8)
    if lp > .01:
        d.text((SAFE_L, 1150), s.get("loop", ""), font=font(52), fill=mix(bg, GOLD, min(1, lp)))

REND = dict(countup=sc_countup, bars=sc_bars, cartoon=sc_cartoon,
            percent=sc_percent, timeline=sc_timeline, sources=sc_sources)

def render(scene, lt):
    bg = NAVY if scene.get("dark") else SURF
    im = Image.new("RGB", (W, H), bg); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 14], fill=GREEN); d.rectangle([0, 14, W, 20], fill=GOLD)
    REND[scene["type"]](d, scene, lt, bg)
    cap = scene.get("caption", "")
    if cap:                                    # burned-in caption, inside safe zone
        f = font(46); a = stagger(lt, 0, 0, .35)
        tw = d.textlength(cap, font=f)
        d.rounded_rectangle([SAFE_L - 18, 1270, SAFE_L + tw + 18, 1336], radius=10,
                            fill=mix(bg, GREEN if not scene.get("dark") else GOLD, a))
        d.text((SAFE_L, 1280), cap, font=f, fill=mix(bg, WHITE if not scene.get("dark") else NAVY, a))
    src = scene.get("source", "")
    if src: d.text((SAFE_L, 1352), "Source: " + src, font=font(28, False), fill=mix(bg, MUTED if not scene.get("dark") else PALE, 1))
    d.text((SAFE_L, 1392), "MandiVista · Market information, not investment advice",
           font=font(26, False), fill=mix(bg, MUTED if not scene.get("dark") else PALE, 1))
    return im

def main():
    spec = json.load(open(sys.argv[1])); out = sys.argv[2]
    scenes = spec["scenes"]
    total = sum(s["dur"] for s in scenes)
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264",
                          "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out],
                         stdin=subprocess.PIPE)
    n = int(total * FPS); t0 = 0.0; idx = 0
    for fi in range(n):
        t = fi / FPS
        while idx < len(scenes) - 1 and t >= t0 + scenes[idx]["dur"]:
            t0 += scenes[idx]["dur"]; idx += 1
        p.stdin.write(render(scenes[idx], t - t0).tobytes())
    p.stdin.close(); p.wait()
    print(f"{out}  {total:.1f}s  {n} frames  {len(scenes)} scenes")

if __name__ == "__main__":
    main()
