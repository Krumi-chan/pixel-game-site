#!/usr/bin/env python3
"""v2 weapon atlas: processed weapon sheet -> assets/sprites/weapons-gear.png + .json ("wpp": 1, pointing up).

    python3 tools/hero/build_weapons_v2.py SHEET.png [--swords SHEET2.png] [--preview out.png]

SHEET is the v2_raw.py output of the ChatGPT weapon sheet: cols x rows cells, one weapon per cell lying flat,
pommel on the left, tip pointing RIGHT, in ORDER (row by row, column 1 first, then column 2). Each weapon is turned
to point up (the format js/fx.js reads: `r` rect, `g` grip point = where the hand holds it).
Grip: the column just below the guard (the tallest column in the left 45 % of a blade) for swords, greatswords and
daggers; hafted weapons (hammers, spears, scythes: GRIP_AT) are held at that share of their length from the butt.
Per weapon also `glow` (a 1 px outline ring in the weapon's accent, for the charge build-up) and `flash` (the
silhouette in near-white, for the full-charge flash), both the same size as `r` and drawn at the same place.
"""
import argparse, json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORDER = ["wanderer-sword", "cinder-blade", "frost-blade", "keyblade", "wanderer-hammer", "cinder-hammer",
         "inferno-greatsword", "lockbreaker", "wanderer-spear", "dragonfang-spear", "storm-spear", "pharaoh-scythe",
         "wraith-scythe", "wanderer-daggers", "stormhorn-daggers", "sun-daggers"]
ACCENT = {"wanderer-sword": "#9fb4d8", "cinder-blade": "#ff7a3a", "frost-blade": "#8fe0ff", "keyblade": "#ffd45c",
          "wanderer-hammer": "#b8a890", "cinder-hammer": "#ff7a3a", "inferno-greatsword": "#ff4a2a", "lockbreaker": "#ffd45c",
          "wanderer-spear": "#c8b89a", "dragonfang-spear": "#ff6a3a", "storm-spear": "#7ad8ff", "pharaoh-scythe": "#ffcf5a",
          "wraith-scythe": "#a8f0ff", "wanderer-daggers": "#b0b0c8", "stormhorn-daggers": "#7ad8ff", "sun-daggers": "#ffcf5a"}
GRIP_AT = {"cinder-hammer": .2, "lockbreaker": .2, "wanderer-spear": .3, "dragonfang-spear": .3, "storm-spear": .3,
           "pharaoh-scythe": .25, "wraith-scythe": .25}

def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def weapons(path):
    """The weapons on a processed sheet in ORDER: pixel islands (gaps up to 2 px bridged, so chains and loose
    bits stay with their weapon), the 16 biggest, column 1 top to bottom then column 2. The raw cells are not a
    whole number of art px at every scale, so a weapon may poke into the next cell: islands, not cells."""
    im = Image.open(path).convert("RGBA"); px = im.load(); W, H = im.size; seen = set(); isl = []
    for y0 in range(H):
        for x0 in range(W):
            if not px[x0, y0][3] or (x0, y0) in seen: continue
            st = [(x0, y0)]; seen.add((x0, y0)); pts = []
            while st:
                x, y = st.pop(); pts.append((x, y))
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        q = (x + dx, y + dy)
                        if 0 <= q[0] < W and 0 <= q[1] < H and q not in seen and px[q][3]: seen.add(q); st.append(q)
            isl.append(pts)
    isl = sorted(isl, key=len, reverse=True)[:16]
    def crop(pts):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; c = Image.new("RGBA", (max(xs) - min(xs) + 1, max(ys) - min(ys) + 1))
        for x, y in pts: c.putpixel((x - min(xs), y - min(ys)), px[x, y])
        return (min(xs) + max(xs)) / 2 >= W / 2, min(ys), c
    return [c for _, _, c in sorted(map(crop, isl), key=lambda t: (t[0], t[1]))]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("sheet"); ap.add_argument("--cols", type=int, default=2)
    ap.add_argument("--rows", type=int, default=8); ap.add_argument("--preview")
    ap.add_argument("--swords", help="sheet processed at another scale; its first 4 weapons replace the first 4")
    a = ap.parse_args()
    found = weapons(a.sheet)
    if a.swords: found[:4] = weapons(a.swords)[:4]  # one-handed swords from a sheet processed at their own scale
    out = {}; pieces = []
    for wid, w in zip(ORDER, found):
        px = w.load(); W, H = w.size
        hts = [sum(1 for y in range(H) if px[x, y][3]) for x in range(W)]
        cols = [[y for y in range(H) if px[x, y][3]] for x in range(W)]
        if wid in GRIP_AT: gx = round(W * GRIP_AT[wid])
        else:
            lim = max(2, int(W * .45)); guard = max(range(lim), key=lambda x: hts[x]); gx = max(0, guard - 3)
        ys = cols[gx] or [H // 2]; gy = round(sum(ys) / len(ys))
        up = w.rotate(90, expand=True)  # tip right -> tip up; (x, y) -> (y, W - 1 - x)
        g = [gy, W - 1 - gx]
        glow = Image.new("RGBA", (up.width + 2, up.height + 2)); flash = Image.new("RGBA", glow.size)
        upp = up.load(); gp = glow.load(); fp = flash.load(); ac = rgb(ACCENT[wid])
        for y in range(up.height):
            for x in range(up.width):
                if upp[x, y][3]: fp[x + 1, y + 1] = (255, 251, 234, 255)
        for y in range(glow.height):
            for x in range(glow.width):
                if fp[x, y][3]: continue
                if any(0 <= x + dx < glow.width and 0 <= y + dy < glow.height and fp[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    gp[x, y] = (*ac, 255)
        body = Image.new("RGBA", glow.size); body.alpha_composite(up, (1, 1))
        pieces.append((wid, body, glow, flash, [g[0] + 1, g[1] + 1]))
    # pack: one column per weapon, rows body / glow / flash
    PW = sum(p[1].width for p in pieces) + len(pieces); PH = max(p[1].height for p in pieces)
    atlas = Image.new("RGBA", (PW, PH * 3)); x = 0
    for wid, body, glow, flash, g in pieces:
        for k, img in enumerate((body, glow, flash)): atlas.alpha_composite(img, (x, PH * k))
        out[wid] = {"r": [x, 0, body.width, body.height], "g": g, "glow": [x, PH, body.width, body.height],
                    "flash": [x, PH * 2, body.width, body.height], "accent": ACCENT[wid]}
        x += body.width + 1
    atlas.save(os.path.join(REPO, "assets/sprites/weapons-gear.png"))
    json.dump({"file": "assets/sprites/weapons-gear.png", "up": 1, "wpp": 1, "weapons": out},
              open(os.path.join(REPO, "assets/sprites/weapons-gear.json"), "w"), indent=1)
    print("weapons", atlas.size, {k: (v["r"][2], v["r"][3]) for k, v in out.items()})
    if a.preview:
        k = 4; pv = Image.new("RGBA", (atlas.width * k, atlas.height * k), (34, 30, 44, 255)); pv.alpha_composite(atlas.resize(pv.size, Image.NEAREST))
        from PIL import ImageDraw
        d = ImageDraw.Draw(pv)
        for v in out.values(): X, Y = (v["r"][0] + v["g"][0]) * k, (v["r"][1] + v["g"][1]) * k; d.rectangle([X - 2, Y - 2, X + 2, Y + 2], fill=(0, 255, 255, 255))
        pv.save(a.preview)

main()
