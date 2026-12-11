#!/usr/bin/env python3
"""v2 hero atlas: processed hero sheets -> assets/sprites/hero.png + hero.json (1 art px = 1 world px, "wpp": 1).

    python3 tools/hero/build_v2.py [--src ~/er-local/art-raw/v2/hero] [--preview out.png]

Input: `<src>/<sheet>.png`, made from the ChatGPT raws by tools/hero/v2_raw.py (6 x 4 cells of 108 px, the hero
50 px tall, feet on one ground line). LAYOUT below says which cells make which animation; a sheet that is missing
is skipped, so the game falls back to idle for animations not drawn yet (heroAnim in js/game.js).
Output frames all share one size (fw x fh) and one foot anchor. Per frame: `hand` (where the game draws the weapon:
the front fist), `anc` (head x, head top, neck y, hip y; used to place armour).
"""
import argparse, json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = 108  # processed cell size

# sheet -> list of (anim, row, first col, frames, ms)
LAYOUT = {
    "hero-a": [("idle-down", 0, 0, 4, 220), ("hurt-down", 0, 4, 2, 110), ("idle-up", 1, 0, 4, 220), ("hurt-up", 1, 4, 2, 110),
               ("idle-right", 2, 0, 4, 220), ("hurt-right", 2, 4, 2, 110), ("death-down", 3, 0, 6, 130)],
    "hero-b": [("run-down", 0, 0, 6, 85), ("run-up", 1, 0, 6, 85), ("run-right", 2, 0, 6, 85), ("dash-right", 3, 0, 4, 55), ("land-right", 3, 4, 2, 80)],
    "hero-c": [("dash-down", 0, 0, 4, 55), ("cast-down", 0, 4, 2, 120), ("dash-up", 1, 0, 4, 55), ("cast-up", 1, 4, 2, 120),
               ("cast-right", 2, 0, 6, 90), ("guard-down", 3, 0, 2, 90), ("guard-up", 3, 2, 2, 90), ("guard-right", 3, 4, 2, 90)],
    "hero-d": [("attack-down", 0, 0, 6, 60), ("attack-up", 1, 0, 6, 60), ("charge-down", 2, 0, 2, 140), ("charge-up", 2, 2, 2, 140),
               ("jump-right", 2, 4, 2, 120), ("drink", 3, 0, 2, 200), ("pickup", 3, 2, 2, 150), ("levelup", 3, 4, 2, 200)],
}
for t in ("sword", "great", "spear", "dagger"):  # one sheet per moveset, all facing right
    LAYOUT["hero-" + t] = [(f"atk-{t}1-right", 0, 0, 6, 60), (f"atk-{t}2-right", 1, 0, 6, 60), (f"atk-{t}3-right", 2, 0, 6, 70),
                           (f"chg-{t}-right", 3, 0, 2, 140), (f"rel-{t}-right", 3, 2, 2, 70), (f"heavy-{t}-right", 3, 4, 2, 90)]
# The plain names the game already asks for, taken from the sword moveset until it picks a moveset itself.
FALLBACK = {"attack-right": "atk-sword1-right", "charge-right": "chg-sword-right"}
# Facing down or up every moveset uses the one hero-d swing and charge hold (heroAnim in js/game.js prefers
# <name>-down / -up over the mirrored -right art).
for t in ("sword", "great", "spear", "dagger"):
    for v in ("down", "up"):
        FALLBACK.update({f"atk-{t}{n}-{v}": f"attack-{v}" for n in (1, 2, 3)}); FALLBACK[f"chg-{t}-{v}"] = f"charge-{v}"

def load_pal():
    j = json.load(open(os.path.join(REPO, "tools/hero/palette-v2.json")))["ramps"]
    return {k: [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in v] for k, v in j.items()}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=os.path.expanduser("~/er-local/art-raw/v2/hero"))
    ap.add_argument("--preview")
    a = ap.parse_args()
    pal = load_pal()
    handc = set(pal["skin"][2:]) | set(pal["leather"][3:])
    frames = {}  # anim -> [(image 108x108, ms)]
    ground = None
    for sheet, rows in LAYOUT.items():
        f = os.path.join(a.src, sheet + ".png")
        if not os.path.exists(f): continue
        im = Image.open(f).convert("RGBA")
        for name, r, c0, n, ms in rows:
            fr = [im.crop(((c0 + i) * C, r * C, (c0 + i + 1) * C, (r + 1) * C)) for i in range(n)]
            if all(x.getbbox() is None for x in fr): continue
            frames[name] = (fr, ms)
    alias = {k: v for k, v in FALLBACK.items() if k not in frames and v in frames}  # same rects, no copied pixels
    if not frames: raise SystemExit("no sheets in " + a.src)
    # ground line: the lowest opaque row of the idle-down frames (all sheets share it)
    ref = frames.get("idle-down", next(iter(frames.values())))[0]
    ground = max(x.getbbox()[3] for x in ref if x.getbbox())
    # every animation's lowest pixel goes on that line (ChatGPT never keeps one ground line across sheets); jumps float
    for name, (fr, ms) in list(frames.items()):
        if name.startswith("jump"): continue
        low = max((x.getbbox()[3] for x in fr if x.getbbox()), default=ground)
        if low != ground:
            moved = []
            for x in fr:
                m = Image.new("RGBA", x.size); m.alpha_composite(x, (0, ground - low) if ground > low else (0, 0), (0, 0) if ground > low else (0, low - ground)); moved.append(m)
            frames[name] = (moved, ms)
    cx = C // 2
    # common frame box around the anchor
    l = t = 10 ** 9; rr = bb = -1
    for fr, _ in frames.values():
        for x in fr:
            b = x.getbbox()
            if b: l, t, rr, bb = min(l, b[0]), min(t, b[1]), max(rr, b[2]), max(bb, b[3])
    l, rr = min(l, 2 * cx - rr), max(rr, 2 * cx - l)  # symmetric, so a mirrored frame keeps its anchor
    fw, fh = rr - l, bb - t
    ax, ay = cx - l, ground - t
    names = list(frames)
    cols = max(len(fr) for fr, _ in frames.values())
    atlas = Image.new("RGBA", (fw * cols, fh * len(names)))
    anims = {}
    for row, name in enumerate(names):
        fr, ms = frames[name]
        rects, hands, ancs = [], [], []
        for i, x in enumerate(fr):
            cut = x.crop((l, t, rr, bb)); atlas.alpha_composite(cut, (i * fw, row * fh))
            rects.append([i * fw, row * fh, fw, fh])
            b = cut.getbbox() or (ax - 10, ay - 50, ax + 10, ay)
            top, hgt = b[1], max(1, b[3] - b[1])
            px = cut.load()
            # front fist: hand-coloured pixels in the arm band, the furthest toward the facing side (right)
            pts = [(xx, yy) for yy in range(top + int(hgt * .3), b[3] - int(hgt * .1)) for xx in range(b[0], b[2])
                   if px[xx, yy][3] and px[xx, yy][:3] in handc]
            if pts:
                mx = max(p[0] for p in pts); near = [p for p in pts if p[0] >= mx - 3]
                hands.append([round(sum(p[0] for p in near) / len(near)), round(sum(p[1] for p in near) / len(near))])
            else:
                hands.append(hands[-1] if hands else None)
            heads = [xx for xx in range(b[0], b[2]) for yy in range(top, top + 4) if px[xx, yy][3]]
            hx = round(sum(heads) / len(heads)) if heads else ax
            ancs.append([hx, top, top + round(hgt * .3), top + round(hgt * .62)])
        first = next((h for h in hands if h), [ax + 8, ay - 22])
        hands = [h or first for h in hands]
        anims[name] = {"frames": len(fr), "ms": ms, "rects": rects, "hand": hands, "anc": ancs}
    out = os.path.join(REPO, "assets/sprites/hero.png"); atlas.save(out)
    hx = lambda c: "#%02x%02x%02x" % c
    for k, v in alias.items(): anims[k] = anims[v]
    j = {"file": "assets/sprites/hero.png", "fw": fw, "fh": fh, "anchor": [ax, ay], "artPx": 1, "wpp": 1,
         "palette": {"outline": "#120e1a", "cape": hx(pal["cloak"][3]), "capeRamp": [hx(c) for c in pal["cloak"]]},
         "grey": [hx(c) for c in pal["steel"][:6]], "brown": [hx(c) for c in pal["leather"]], "anims": anims}
    json.dump(j, open(os.path.join(REPO, "assets/sprites/hero.json"), "w"), separators=(",", ":"))
    print("hero atlas", atlas.size, "frame", (fw, fh), "anchor", (ax, ay), len(names), "anims:", " ".join(names))
    if a.preview:
        k = 4; pv = Image.new("RGBA", (atlas.width * k, atlas.height * k), (34, 30, 44, 255))
        pv.alpha_composite(atlas.resize(pv.size, Image.NEAREST))
        from PIL import ImageDraw
        d = ImageDraw.Draw(pv)
        for row, name in enumerate(names):
            for i, h in enumerate(anims[name]["hand"]):
                X, Y = (i * fw + h[0]) * k, (row * fh + h[1]) * k; d.rectangle([X, Y, X + k, Y + k], fill=(0, 255, 255, 255))
                X, Y = (i * fw + ax) * k, (row * fh + ay) * k; d.rectangle([X - k, Y, X + k, Y + k], fill=(0, 255, 0, 255))
        pv.save(a.preview)

main()
