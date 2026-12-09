"""Gear weapon art -> game weapon atlas (assets/sprites/weapons-gear.png + weapons-gear.json).
  python3 tools/hero/build_weapons.py [weapons.png] [weapons_grips.json]
Input: /Users/seiya/Desktop/er-work/art-raw/gear/weapons.png, 4x4 cells of 40 px, each weapon pointing straight up,
grip pixels in weapons_grips.json. The art has 16 weapons; the contract has 16 ids that do not all match one to one,
so MAP picks a cell per id and an optional accent recolour (duplicates get the weapon's own accent hue).
Output per id: r = [x, y, w, h] in the atlas (cropped to the art), g = grip [x, y] inside that rect."""
import colorsys, json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RAW = "/Users/seiya/Desktop/er-work/art-raw/gear"
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAW, "weapons.png")
GRIPS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(RAW, "weapons_grips.json")
C = 40
MAP = {  # id: (row, col, accent hex to recolour the glow to, or None)
    "wanderer-sword": (0, 0, None), "cinder-blade": (0, 0, "ember"), "frost-blade": (0, 1, None), "keyblade": (0, 3, None),
    "wanderer-hammer": (1, 0, None), "cinder-hammer": (1, 1, None), "inferno-greatsword": (1, 2, None), "lockbreaker": (1, 3, "#ffd45c"),
    "wanderer-spear": (2, 0, None), "dragonfang-spear": (2, 1, None), "storm-spear": (2, 1, "#7ad8ff"), "pharaoh-scythe": (2, 2, None), "wraith-scythe": (2, 3, None),
    "wanderer-daggers": (3, 0, None), "stormhorn-daggers": (3, 1, "#7ad8ff"), "sun-daggers": (3, 2, None),
}
im = Image.open(SRC).convert("RGBA")
grips = {(w["row"], w["column"]): w["grip"] for w in json.load(open(GRIPS))["weapons"]}


def recolour(cell, accent):  # saturated pixels take the accent's hue, keeping their own lightness
    th = colorsys.rgb_to_hls(*[int(accent[i:i + 2], 16) / 255 for i in (1, 3, 5)])[0]
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            if s > .35 and l > .2: px[x, y] = tuple(round(v * 255) for v in colorsys.hls_to_rgb(th, l, s)) + (a,)
    return cell


def ember(cell, gy):  # the steel blade above the grip turns to a glowing ember ramp (the outline stays)
    ramp = [(.85, (255, 226, 160)), (.62, (255, 154, 58)), (.42, (224, 86, 42)), (.22, (138, 42, 30))]
    px = cell.load()
    for y in range(min(cell.height, gy - 2)):
        for x in range(cell.width):
            r, g, b, a = px[x, y]
            if not a: continue
            l = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)[1]
            for k, col in ramp:
                if l > k: px[x, y] = col + (a,); break
    return cell


out = Image.new("RGBA", (C * len(MAP), C), (0, 0, 0, 0))
j = {"file": "assets/sprites/weapons-gear.png", "up": 1, "weapons": {}}
for i, (wid, (r, c, acc)) in enumerate(MAP.items()):
    cell = im.crop((c * C, r * C, c * C + C, r * C + C))
    if acc == "ember": cell = ember(cell, grips[(r, c)][1])
    elif acc: cell = recolour(cell, acc)
    x0, y0, x1, y1 = cell.getbbox()
    out.paste(cell.crop((x0, y0, x1, y1)), (i * C, 0))
    gx, gy = grips[(r, c)]
    j["weapons"][wid] = {"r": [i * C, 0, x1 - x0, y1 - y0], "g": [gx - x0, gy - y0]}
out.save(os.path.join(ROOT, "assets/sprites/weapons-gear.png"))
json.dump(j, open(os.path.join(ROOT, "assets/sprites/weapons-gear.json"), "w"), indent=1)
print("weapons", len(MAP))
