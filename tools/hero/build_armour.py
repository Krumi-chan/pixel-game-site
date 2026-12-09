"""Armour overlay art -> game armour atlas (assets/sprites/armor.png + armor.json).
  python3 tools/hero/build_armour.py [raw armour folder]
Input: armour_<set>_overlay.png files (96x96: 3x3 cells of 32 px; rows helm, chest, legs; columns down, up, side),
each piece placed where it sits on the hero's idle frame 0 of that view. "starter" is the wanderer set.
Output per set, slot and view: r = [x, y, w, h] in the atlas, o = [x, y] of the piece inside the 32 px hero cell.
ref = the hero atlas anchors (anc) of idle frame 0 per view, so the game can move each piece with the frame's own
anchors (js/game.js drawHero). Run tools/hero/build_gear.py first."""
import glob, json, os, re, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RAW = sys.argv[1] if len(sys.argv) > 1 else "/Users/seiya/Desktop/er-work/art-raw/gear/armour"
NAME = {"starter": "wanderer", "wanderer": "wanderer", "keys": "keybearer"}
C = 32
hero = json.load(open(os.path.join(ROOT, "assets/sprites/hero.json")))
ref = {v: hero["anims"]["idle-" + v]["anc"][0] for v in ("down", "up", "right")}
pieces = []


def despeck(cell, share=.15):  # drop stray specks and detached lines: 8-connected groups under share of the biggest
    px, seen, groups = cell.load(), set(), []
    for y0 in range(C):
        for x0 in range(C):
            if (x0, y0) in seen or not px[x0, y0][3]: continue
            group, todo = [], [(x0, y0)]; seen.add((x0, y0))
            while todo:
                x, y = todo.pop(); group.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        q = (x + dx, y + dy)
                        if 0 <= q[0] < C and 0 <= q[1] < C and q not in seen and px[q][3]: seen.add(q); todo.append(q)
            groups.append(group)
    big = max((len(g) for g in groups), default=0)
    for g in groups:
        if len(g) < big * share:
            for q in g: px[q] = (0, 0, 0, 0)
    return cell
for f in sorted(glob.glob(os.path.join(RAW, "armour_*_overlay.png"))):
    name = re.match(r"armour_(.+)_overlay\.png", os.path.basename(f)).group(1)
    if re.search(r"_v\d+$", name): continue  # older versions kept beside the final file
    im = Image.open(f).convert("RGBA")
    if im.size != (96, 96): print("skip (size)", f, im.size); continue
    for r, slot in enumerate(("helm", "chest", "legs")):
        for c, view in enumerate(("down", "up", "right")):
            cell = im.crop((c * C, r * C, c * C + C, r * C + C))
            if view != "up": cell = despeck(cell)  # back views are a few deliberate pixels
            bb = cell.getbbox()
            if bb: pieces.append((NAME.get(name, name), slot, view, cell.crop(bb), bb))
W = max(1, sum(p[3].width for p in pieces))
out = Image.new("RGBA", (W, C), (0, 0, 0, 0))
j = {"file": "assets/sprites/armor.png", "ref": ref, "sets": {}}
x = 0
for s, slot, view, img, bb in pieces:
    out.paste(img, (x, 0))
    j["sets"].setdefault(s, {}).setdefault(slot, {})[view] = {"r": [x, 0, img.width, img.height], "o": [bb[0], bb[1]]}
    x += img.width
# Inventory icons: armour_<set>_icons.png, 3 cells of 32 px (helm, chest, legs) -> a second row of the atlas.
icons = []
for f in sorted(glob.glob(os.path.join(RAW, "armour_*_icons.png"))):
    name = NAME.get(*[re.match(r"armour_(.+)_icons\.png", os.path.basename(f)).group(1)] * 2)
    if re.search(r"_v\d+$", name): continue
    im = Image.open(f).convert("RGBA")
    for k, slot in enumerate(("helm", "chest", "legs")):
        if im.width >= (k + 1) * C: icons.append((name + "-" + slot, im.crop((k * C, 0, k * C + C, C))))
full = Image.new("RGBA", (max(W, len(icons) * C), C * 2), (0, 0, 0, 0)); full.paste(out, (0, 0))
j["icons"] = {}
for k, (iid, img) in enumerate(icons): full.paste(img, (k * C, C)); j["icons"][iid] = [k * C, C, C, C]
out = full
out.save(os.path.join(ROOT, "assets/sprites/armor.png"))
json.dump(j, open(os.path.join(ROOT, "assets/sprites/armor.json"), "w"), indent=1)
print("armour sets", list(j["sets"]), len(pieces), "pieces")
