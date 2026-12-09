"""Hooded-wanderer hero sheet -> game hero atlas (assets/sprites/hero.png + hero.json).

  python3 tools/hero/build_gear.py [sheet.png]

Input: the 32x32-cell sheet (6 columns x 16 rows, transparent background, 1 art pixel = 1 image pixel) from
/Users/seiya/Desktop/er-work/art-raw/gear/*/hero_base.png. Row layout: Art/Overnight-Art-Brief.md (pixel game vault).
Output keeps the old atlas format that js/game.js and js/net.js read (anims -> frames, ms, rects, hand), plus per
frame anchors for the armour overlays: anc = [headX, headTop, neckY, hipY] in frame pixels.
Missing poses (jump, cast, drink...) are aliases that reuse existing frames.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
SRC = sys.argv[1] if len(sys.argv) > 1 else "/Users/seiya/Desktop/er-work/art-raw/gear/hero_base.png"
C = 32
# (name, row, first col, frames, ms)
LAYOUT = [
    ("idle-down", 0, 0, 4, 220), ("idle-up", 1, 0, 4, 220), ("idle-right", 2, 0, 4, 220),
    ("run-down", 3, 0, 6, 95), ("run-up", 4, 0, 6, 95), ("run-right", 5, 0, 6, 95),
    ("dash-down", 6, 0, 3, 50), ("dash-up", 7, 0, 3, 50), ("dash-right", 8, 0, 3, 50),
    ("attack-down", 9, 0, 4, 45), ("attack-up", 10, 0, 4, 45), ("attack-right", 11, 0, 4, 45),
    ("charge-down", 12, 0, 2, 140), ("charge-up", 12, 2, 2, 140), ("charge-right", 12, 4, 2, 140),
    ("guard-down", 13, 0, 2, 90), ("guard-up", 13, 2, 2, 90), ("guard-right", 13, 4, 2, 90),
    ("hurt-down", 14, 0, 1, 120), ("hurt-up", 14, 1, 1, 120), ("hurt-right", 14, 2, 1, 120),
    ("death-down", 15, 0, 6, 130),
]
# Aliases: name -> list of (anim, frame), ms
ALIAS = {}
for d in ("down", "up", "right"):
    ALIAS["jump-" + d] = ([("charge-" + d, 0), ("run-" + d, 1), ("run-" + d, 2), ("run-" + d, 4), ("charge-" + d, 1)], 100)
    ALIAS["cast-" + d] = ([("attack-" + d, i) for i in range(4)], 90)
ALIAS["drink"] = ([("guard-down", 0), ("guard-down", 1)], 250)
ALIAS["pickup"] = ([("charge-down", 0), ("charge-down", 1)], 200)
ALIAS["levelup"] = ([("idle-down", 0), ("idle-down", 1)], 300)

im = Image.open(SRC).convert("RGBA")
px = im.load()


def kind(c):  # colour class: outline, eye glint, cape red, leather brown, or cloth grey (the armour overlays recolour cloth)
    r, g, b = c[:3]
    if (r + g + b) / 3 < 32: return "outline"
    if (r + g + b) / 3 > 150 or b > r + 30 and (r + g + b) / 3 > 110: return "eye"
    if r > g * 1.6 and r > b * 1.2: return "red"
    if r >= b + 8 and r >= g + 8: return "brown"
    return "grey"


COLS = {px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3]}
GREY = {c for c in COLS if kind(c) == "grey"}
BROWN = {c for c in COLS if kind(c) == "brown"}
W = max(f + n for _, _, f, n, _ in LAYOUT)
out = Image.new("RGBA", (W * C, len(LAYOUT) * C), (0, 0, 0, 0))
anims = {}


def frame_info(x0, y0):
    ys = [y for y in range(C) for x in range(C) if px[x0 + x, y0 + y][3]]
    top, bot = min(ys), max(ys)
    h = bot - top
    head = [x for x in range(C) for y in range(top, top + 6) if px[x0 + x, y0 + y][3]]
    hx = round((min(head) + max(head)) / 2) if head else 16
    neck, hip = top + round(h * .46), top + round(h * .85)
    # weapon hand: the right-most leather (glove) pixel above the hips
    br = [(x, y) for y in range(neck, hip + 1) for x in range(C) if px[x0 + x, y0 + y][3] and px[x0 + x, y0 + y][:3] in BROWN]
    hand = None
    if br:
        mx = max(x for x, _ in br)
        ys2 = [y for x, y in br if x >= mx - 1]
        hand = [mx, round(sum(ys2) / len(ys2))]
    return [hx, top, neck, hip], hand


for row, (name, r, c0, n, ms) in enumerate(LAYOUT):
    rects, hands, anc = [], [], []
    for i in range(n):
        x0, y0 = (c0 + i) * C, r * C
        out.paste(im.crop((x0, y0, x0 + C, y0 + C)), (i * C, row * C))
        a, h = frame_info(x0, y0)
        rects.append([i * C, row * C, C, C]); anc.append(a); hands.append(h)
    for i, h in enumerate(hands):  # hidden hands borrow the nearest frame's
        if h is None:
            near = [hh for hh in hands if hh] or [[22, 22]]
            hands[i] = near[0]
    mx = sorted(h[0] for h in hands)[len(hands) // 2]; my = sorted(h[1] for h in hands)[len(hands) // 2]
    hands = [h if abs(h[0] - mx) <= 6 else [mx, my] for h in hands]  # a stray glove pixel (back views) -> the anim's usual hand
    anims[name] = {"frames": n, "ms": ms, "rects": rects, "hand": hands, "anc": anc}
for name, (src, ms) in ALIAS.items():
    anims[name] = {"frames": len(src), "ms": ms, "alias": 1,
                   **{k: [anims[a][k][i] for a, i in src] for k in ("rects", "hand", "anc")}}

os.makedirs(os.path.join(ROOT, "assets/sprites"), exist_ok=True)
out.save(os.path.join(ROOT, "assets/sprites/hero.png"))
j = {"file": "assets/sprites/hero.png", "fw": C, "fh": C, "anchor": [16, 29], "artPx": 1,
     "palette": {"outline": "#191922", "cape": "#813047"}, "grey": sorted(["#%02x%02x%02x" % c for c in GREY]),
     "brown": sorted(["#%02x%02x%02x" % c for c in BROWN]), "anims": anims}
with open(os.path.join(ROOT, "assets/sprites/hero.json"), "w") as f:
    json.dump(j, f, separators=(",", ":"))
print("hero atlas", out.size, len(anims), "anims")
