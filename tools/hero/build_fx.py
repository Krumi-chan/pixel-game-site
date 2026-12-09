"""Combat effect sheets from the art (art-raw/gear/fx/) -> assets/fx/gear-slashes.png, gear-combat.png and combat.json.
  python3 tools/hero/build_fx.py [art-raw/gear/fx folder]
js/fx.js plays one row of a sheet per effect (the json "row" field).
  gs-<type>-<l|h|c>: light, heavy and charged smear per weapon type, 3 frames, hero centre at (32,40), facing right.
    "ext" is the arc's reach in art px from that point (frame 1), so the game can scale it to the hit's reach.
  charge-release, parry-flash, dash-perfect, dash-trail, hit-spark, impact, crit-star: 64 px cells centred at (32,32)."""
import json, math, os, shutil, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RAW = sys.argv[1] if len(sys.argv) > 1 else "/Users/seiya/Desktop/er-work/art-raw/gear/fx"
OUT, C = os.path.join(ROOT, "assets/fx"), 64
TYPES, KINDS = ("sword", "great", "spear", "dagger"), "lhc"
COMBAT = [("charge-release", 6), ("parry-flash", 4), ("dash-perfect", 5), ("dash-trail", 4), ("hit-spark", 4), ("impact", 5), ("crit-star", 4)]


def entry(name, file, row, n, fps, pivot, **kw):
    return dict(id=name, file="assets/fx/" + file, w=C, h=C, cols=n, row=row, frames=n, fps=fps, loop=False, pivot=pivot, speed=1, act=None, **kw)


j = {}
sl = Image.open(os.path.join(RAW, "fx_slashes.png")).convert("RGBA"); shutil.copy(os.path.join(RAW, "fx_slashes.png"), os.path.join(OUT, "gear-slashes.png"))
for t, typ in enumerate(TYPES):
    for k, kind in enumerate(KINDS):
        row = t * 3 + k; a = sl.crop((0, row * C, C, row * C + C)).split()[3].load()
        ext = max((math.hypot(x - 32, y - 40) for y in range(C) for x in range(C) if a[x, y] > 40), default=24)
        j["gs-%s-%s" % (typ, kind)] = entry("gs-%s-%s" % (typ, kind), "gear-slashes.png", row, 3, 18, [32, 40], ext=round(ext))
shutil.copy(os.path.join(RAW, "fx_combat.png"), os.path.join(OUT, "gear-combat.png"))
for row, (name, n) in enumerate(COMBAT): j[name] = entry(name, "gear-combat.png", row, n, 20, [32, 32])
json.dump(j, open(os.path.join(OUT, "combat.json"), "w"), indent=1)
print({k: v.get("ext") for k, v in j.items() if "ext" in v})
