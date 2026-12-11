#!/usr/bin/env python3
"""v2 effect sheets: a processed 6 x 4 effect sheet -> assets/fx/v2-<name>.png + its entries ("wpp": 1).

    python3 tools/hero/build_fx_v2.py fx-a ~/er-local/art-raw/v2/fx/fx-a.png [--fps 18]

The sheet is the v2_raw.py output of a ChatGPT effect sheet: 6 frames per row, 4 rows, every effect drawn round the
cell centre (the pivot: the hand for slashes, the hit point for sparks), facing right. ROWS names the effects each
row becomes; an id that already exists in assets/fx/{pixelfx,spritefx,combat}.json is replaced in that file (the
names the combat code plays stay the same), a new one goes to combat.json.
ext = half the row's reach in art px: callers size a smear as scale = reach / ext with v1 scales, and js/fx.js draws
a wpp 1 sheet at half the caller's scale, so the drawn reach matches the hit's range.
"""
import argparse, json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FX = os.path.join(REPO, "assets/fx")
ROWS = {  # (ids, fps, how) per row. how: "slash" = pivot at the left middle of the row's drawings (the arc's base,
    # where the hand is), "centre" = the cell centre (sparks, stars); "-m" mirrors the row left-right first (ChatGPT
    # drew the crescent bulging toward the hero)
    "fx-a": [(["gs-sword-l", "gs-spear-h"], 18, "slash-m"), (["gs-sword-h", "gs-sword-c"], 16, "slash"),
             (["gs-great-l", "gs-great-c"], 15, "slash-m"), (["gs-spear-l"], 18, "slash")],
    "fx-b": [(["gs-dagger-l"], 20, "slash-m"), (["gs-dagger-h"], 18, "slash"),
             (["hit-spark", "hit-sword", "hit-dagger", "hit-spear", "hit-axe", "hit-mace"], 20, "centre"),
             (["crit-star", "charge-full", "crit-sword", "crit-dagger", "crit-spear", "crit-axe", "crit-mace"], 16, "centre")],
    "fx-c": [(["charge-release"], 18, "slash"), (["parry-flash"], 18, "centre"), (["dash-perfect"], 16, "centre"),
             (["impact"], 18, "centre")],
    # element bursts (about 80 px): new names, because the v1 explode / frost-nova / bolt-hit sheets are drawn 2.7-5x
    # bigger and their callers size them to blast radii; COMBAT picks scales when it switches to these
    "fx-d": [(["el-fire"], 14, "centre"), (["el-frost"], 14, "centre"), (["el-storm"], 16, "centre"),
             (["el-shadow"], 14, "centre")],
    # weapon traits (js/gear.js TR): played by js/game.js where each trait fires
    "tr-a": [(["tr-wanderer-sword"], 16, "centre"), (["tr-cinder-blade"], 14, "centre"), (["tr-frost-blade"], 14, "centre"),
             (["tr-keyblade"], 14, "centre")],
    "tr-b": [(["tr-wanderer-hammer"], 16, "centre"), (["tr-cinder-hammer"], 16, "centre"),
             (["tr-inferno-greatsword"], 10, "centre"), (["tr-lockbreaker"], 14, "centre")],
    "tr-c": [(["tr-wanderer-spear"], 18, "centre"), (["tr-dragonfang-spear"], 14, "centre"), (["tr-storm-spear"], 16, "centre"),
             (["tr-pharaoh-scythe"], 16, "centre")],
    "tr-d": [(["tr-wraith-scythe"], 14, "centre"), (["tr-wanderer-daggers"], 18, "centre"), (["tr-stormhorn-daggers"], 16, "centre"),
             (["tr-sun-daggers"], 16, "centre")],
    # the last v1 smears: slam ("hand" = the left edge at the cell's middle height: the dust sits below the hand),
    # charged spear spin, charged dagger flurry, dash wake
    # weapon skills on E (js/gear.js SK): played by js/game.js SKILLS. "slash" rows are launches from the hand
    "sk-a": [(["sk-wanderer-sword"], 18, "slash"), (["sk-wanderer-hammer"], 15, "centre"), (["sk-wanderer-spear"], 18, "slash"),
             (["sk-wanderer-daggers"], 18, "slash")],
    "sk-b": [(["sk-cinder-blade"], 16, "slash"), (["sk-frost-blade"], 14, "centre"), (["sk-keyblade"], 12, "centre"),
             (["sk-cinder-hammer"], 12, "centre")],
    "sk-c": [(["sk-inferno-greatsword"], 14, "centre"), (["sk-lockbreaker"], 15, "centre"), (["sk-dragonfang-spear"], 14, "slash"),
             (["sk-storm-spear"], 18, "slash")],
    "sk-d": [(["sk-pharaoh-scythe"], 10, "centre"), (["sk-wraith-scythe"], 16, "centre"), (["sk-stormhorn-daggers"], 16, "centre"),
             (["sk-sun-daggers"], 14, "centre")],
    # ultimates on Q, per weapon type (js/game.js ultBody)
    "ul": [(["ul-sword"], 14, "centre"), (["ul-great"], 12, "centre"), (["ul-spear"], 12, "centre"), (["ul-dagger"], 16, "centre")],
    # feet effects (js/fx.js watch): the hero's feet are the cell centre
    # ("foot" = the bottom of the row's drawings, less 5 px: dust rests on the ground there)
    "fx-f": [(["land_dust"], 16, "foot"), (["roll_dust"], 18, "foot"), (["jump_dust"], 16, "centre"), (["heal"], 10, "foot")],
    "fx-e": [(["gs-great-h"], 15, "hand"), (["gs-spear-c"], 18, "centre"), (["gs-dagger-c"], 20, "slash"),
             (["dash-trail"], 20, "centre")],
}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("name", choices=ROWS); ap.add_argument("sheet")
    a = ap.parse_args()
    im = Image.open(a.sheet).convert("RGBA"); C = im.width // 6; CH = im.height // 4
    rel = "assets/fx/v2-%s.png" % a.name
    files = {f: json.load(open(os.path.join(FX, f + ".json"))) for f in ("pixelfx", "spritefx", "combat")}; touched = set()
    for r, (ids, fps, how) in enumerate(ROWS[a.name]):
        if how.endswith("-m"):
            for f in range(6):
                b = (f * C, r * CH, (f + 1) * C, (r + 1) * CH); im.paste(im.crop(b).transpose(Image.FLIP_LEFT_RIGHT), b[:2])
        box = None
        for f in range(6):
            b = im.crop((f * C, r * CH, (f + 1) * C, (r + 1) * CH)).getbbox()
            if b: box = b if not box else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        box = box or (0, 0, C, CH)
        pv = [box[0], (box[1] + box[3]) // 2] if how.startswith("slash") else [box[0], CH // 2] if how == "hand" else [C // 2, box[3] - 5] if how == "foot" else [C // 2, CH // 2]
        reach = max(1, box[2] - pv[0])
        for i in ids:
            m = {"id": i, "file": rel, "w": C, "h": CH, "cols": 6, "row": r, "frames": 6, "fps": fps, "loop": False,
                 "pivot": pv, "speed": 1, "act": None, "wpp": 1, "ext": max(1, reach // 2)}
            home = next((f for f, j in files.items() if i in j), "combat"); files[home][i] = m; touched.add(home)
        print(a.name, "row", r, ids[0], "pivot", pv, "reach", reach)
    im.save(os.path.join(REPO, rel))
    for f in touched: json.dump(files[f], open(os.path.join(FX, f + ".json"), "w"), indent=1)

main()
