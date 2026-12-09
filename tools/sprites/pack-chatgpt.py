#!/usr/bin/env python3
"""Pack ChatGPT-made sprite sheets (round 2 overnight art) into assets/sprites/.

Usage:
  python3 tools/sprites/pack-chatgpt.py [ids...]        # pack the listed ids (default: all whose source exists)
  python3 tools/sprites/pack-chatgpt.py --check [ids...] # only validate, write nothing

Sources: /Users/seiya/Desktop/er-work/art-raw/gear/round2/<id>.png (override with SRC=...).
Each source must be exactly (frames * fw) x (rows * fh). Alpha is snapped to 0/255.
The anchor (feet point) is measured from idle frame 0: x = bbox centre, y = lowest opaque row.
Entries keep their key order in sprites.json; new ids are appended.

Note: `node tools/sprites/build.js write` redraws the old code-drawn sprites and would
overwrite these PNGs. Re-run this script after it if you ever use it.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.environ.get("SRC", "/Users/seiya/Desktop/er-work/art-raw/gear/round2")
JSON = os.path.join(ROOT, "assets/sprites/sprites.json")

ENEMY = [("idle", 4, 160), ("move", 4, 120), ("attack", 4, 110)]
BOSS = ENEMY + [("special", 4, 140)]
NPC = [("idle", 4, 160)]
SHEETS = {
    "slime": (32, 32, ENEMY), "sproutling": (32, 32, ENEMY), "cactling": (32, 32, ENEMY),
    "frostwolf": (40, 32, ENEMY), "icesprite": (32, 32, ENEMY), "scorpion": (40, 32, ENEMY),
    "skeleton": (32, 40, ENEMY), "emberimp": (32, 32, ENEMY),
    "merchant": (32, 40, NPC), "blacksmith": (32, 40, NPC), "innkeeper": (32, 40, NPC),
    "mystic": (32, 40, NPC), "quest": (32, 40, NPC), "sage": (32, 40, NPC),
    "yeti": (96, 96, BOSS), "sandworm": (80, 112, BOSS), "mushroom": (96, 96, BOSS),
    "boar": (80, 64, BOSS), "scarab": (80, 72, BOSS),
}
# Fixed anchors, where the measured feet point is not the ground point (floating sprites hover above it).
ANCHOR = {"icesprite": [16, 30]}


def pack(sid, check):
    fw, fh, rows = SHEETS[sid]
    src = os.path.join(SRC, sid + ".png")
    if not os.path.exists(src):
        return None
    im = Image.open(src).convert("RGBA")
    want = (max(n for _, n, _ in rows) * fw, len(rows) * fh)
    if im.size != want:
        raise SystemExit(f"{sid}: {im.size} != {want}")
    im.putalpha(im.getchannel("A").point(lambda a: 255 if a >= 128 else 0))
    for r, (name, n, _) in enumerate(rows):
        for c in range(n):
            if not im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh)).getbbox():
                raise SystemExit(f"{sid}: empty frame {name} {c}")
    b = im.crop((0, 0, fw, fh)).getbbox()
    anchor = ANCHOR.get(sid) or [(b[0] + b[2]) // 2, b[3] - 1]
    entry = {"file": f"assets/sprites/{sid}.png", "fw": fw, "fh": fh,
             "anims": {name: {"row": r, "frames": n, "ms": ms} for r, (name, n, ms) in enumerate(rows)},
             "anchor": anchor}
    if not check:
        im.save(os.path.join(ROOT, entry["file"]))
    return entry


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    check = "--check" in sys.argv
    ids = args or list(SHEETS)
    data = json.load(open(JSON))
    for sid in ids:
        e = pack(sid, check)
        if e is None:
            print(f"{sid}: no source, skipped")
            continue
        data[sid] = e
        print(f"{sid}: ok {e['fw']}x{e['fh']} anchor {e['anchor']}")
    if not check:
        with open(JSON, "w") as f:
            json.dump(data, f, indent=2)
            f.write("\n")


main()
