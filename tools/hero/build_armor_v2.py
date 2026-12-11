#!/usr/bin/env python3
"""v2 armour overlays: processed piece sheet -> assets/sprites/armor.png + armor.json (drawArmour in js/game.js).

    python3 tools/hero/build_armor_v2.py ~/er-local/art-raw/v2/hero/armor.png [--preview out.png]

The sheet is `v2_raw.py armor-raw.png armor.png --cols 9 --rows 6 --scale 5` (ChatGPT drew the pieces about 1.7x the asked size) of the ChatGPT piece sheet:
9 columns (hood, mantle, greaves x down / up / right) by 6 rows (SETS), one loose piece per cell, at hero scale.
Each piece is placed on the hero's idle frame of its view by the frame anchors (hero.json anc = headX, top, neck,
hip): the hood over the head top, the mantle on the neck line, the greaves standing on the ground; drawArmour then
follows the anchors frame by frame. The Wanderer set is what the base hero already wears, so its pieces are empty.
The v1 pieces are dropped; the inventory icons (armor.json "icons") keep their place at the top of the atlas.
"""
import argparse, json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SETS = ["cinder", "inferno", "storm", "pharaoh", "wraith", "keybearer"]
SLOTS, VIEWS = ["helm", "chest", "legs"], ["down", "up", "right"]

def main_island(cell):
    """The piece in a cell without bits of its neighbours: pixel islands (2 px gaps bridged), keeping those at least
    a twelfth the size of the biggest (a pauldron apart from its mantle stays)."""
    px = cell.load(); W, H = cell.size; seen = set(); isl = []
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
    if not isl: return Image.new("RGBA", (1, 1))
    big = max(map(len, isl)); out = Image.new("RGBA", cell.size)
    for pts in isl:
        if len(pts) * 12 >= big:
            for q in pts: out.putpixel(q, px[q])
    return out.crop(out.getbbox())

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("sheet"); ap.add_argument("--preview"); a = ap.parse_args()
    sh = Image.open(a.sheet).convert("RGBA"); cw, ch = sh.width / 9, sh.height / 6
    hj = json.load(open(os.path.join(REPO, "assets/sprites/hero.json"))); ground = hj["anchor"][1]
    ref = {v: hj["anims"]["idle-" + v]["anc"][0] for v in VIEWS}
    aj = json.load(open(os.path.join(REPO, "assets/sprites/armor.json")))
    old = Image.open(os.path.join(REPO, "assets/sprites/armor.png")).convert("RGBA")
    ih = max([r[1] + r[3] for r in aj["icons"].values()] or [0])  # keep the icon rows
    pieces = []
    for si, s in enumerate(SETS):
        for k in range(9):
            cell = sh.crop((round(k * cw), round(si * ch), round((k + 1) * cw), round((si + 1) * ch)))
            pieces.append((s, SLOTS[k // 3], VIEWS[k % 3], main_island(cell)))
    W = max(old.width, sum(p[3].width + 1 for p in pieces[:27]), sum(p[3].width + 1 for p in pieces[27:]))
    H = ih + 1 + 2 * max(p[3].height for p in pieces) + 2
    atlas = Image.new("RGBA", (W, H)); atlas.alpha_composite(old.crop((0, 0, old.width, ih)))
    sets = {"wanderer": {sl: {v: {"r": [W - 1, H - 1, 1, 1], "o": [0, 0]} for v in VIEWS} for sl in SLOTS}}  # empty pixel
    x, y, rowh = 0, ih + 1, 0
    for n, (s, sl, v, im) in enumerate(pieces):
        if n == 27: x, y = 0, y + rowh + 1
        atlas.alpha_composite(im, (x, y)); rowh = max(rowh, im.height)
        hx, top, neck, hip = ref[v]; w, h = im.size
        o = [hx - w // 2, top - 2] if sl == "helm" else [hx - w // 2, neck - 2] if sl == "chest" else [hx - w // 2, ground - h]
        sets.setdefault(s, {}).setdefault(sl, {})[v] = {"r": [x, y, w, h], "o": o}
        x += w + 1
    atlas.save(os.path.join(REPO, "assets/sprites/armor.png"))
    aj.update({"ref": ref, "sets": sets, "wpp": 1})
    json.dump(aj, open(os.path.join(REPO, "assets/sprites/armor.json"), "w"), indent=1)
    print("armor", atlas.size, {s: [list(sets[s][sl]["down"]["r"][2:]) for sl in SLOTS] for s in SETS})
    if a.preview:  # each set on the idle frames of the three views, 4x
        hero = Image.open(os.path.join(REPO, "assets/sprites/hero.png")).convert("RGBA")
        fw, fh = 106, 70; pv = Image.new("RGBA", (fw * 3, fh * len(SETS)), (34, 30, 44, 255))
        for si, s in enumerate(SETS):
            for vi, v in enumerate(VIEWS):
                r = hj["anims"]["idle-" + v]["rects"][0]; pv.alpha_composite(hero.crop((r[0], r[1], r[0] + r[2], r[1] + r[3])), (vi * fw, si * fh))
                for sl in ["legs", "chest", "helm"]:
                    p = sets[s][sl][v]; pr = p["r"]
                    pv.alpha_composite(atlas.crop((pr[0], pr[1], pr[0] + pr[2], pr[1] + pr[3])), (vi * fw + p["o"][0], si * fh + p["o"][1]))
        pv.resize((pv.width * 4, pv.height * 4), Image.NEAREST).save(a.preview)

main()
