#!/usr/bin/env python3
"""v2 skill-tree and spell icons: processed badge sheet -> assets/sprites/skills.png + skills.json (32 px cells).

    python3 tools/hero/build_skills_v2.py ~/er-local/art-raw/v2/hero/skills.png

The sheet is `v2_raw.py skills-raw.png skills.png --cols 8 --rows 5 --scale 5.3 --nopal --colors 64` of the
ChatGPT badge sheet (with the redrawn Soul Drain badge, skills-drain-raw.png, snapped to the sheet's colours plus
the fx_storm, fx_blood and outline ramps, pasted into its cell): 40 badges in IDS order (the tree ids, js/rpg.js NODES ids, then its SP spell ids). Each badge is
cut to its pixels and centred in a 32 px cell (a 33 px badge loses its outermost row or column).
skills.json: {"cell": 32, "map": {id: [col, row]}}; trees are "tree-w", "tree-g", "tree-b".
"""
import json, os, sys
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDS = ["tree-w", "tree-g", "tree-b",
       "keen", "thirst", "fury", "cruel", "exec", "reaper", "swift", "wind", "light", "flow", "opp", "tail",
       "hide", "will", "rhythm", "steady", "last", "aegis",
       "mend", "boar", "stag", "mushroom", "goose", "scarab", "sandworm", "widow", "pharaoh", "golem", "ashknight",
       "forge", "dragon", "yeti", "wraith", "hierophant", "keys", "void", "drain"]
CELL, COLS = 32, 8

sh = Image.open(sys.argv[1]).convert("RGBA"); cw, ch = sh.width / 8, sh.height / 5
out = Image.new("RGBA", (COLS * CELL, (len(IDS) + COLS - 1) // COLS * CELL)); mp = {}
for n, i in enumerate(IDS):
    c, r = n % 8, n // 8
    b = sh.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
    b = b.crop(b.getbbox()); w, h = min(CELL, b.width), min(CELL, b.height)
    b = b.crop(((b.width - w) // 2, (b.height - h) // 2, (b.width - w) // 2 + w, (b.height - h) // 2 + h))
    x, y = (n % COLS) * CELL, (n // COLS) * CELL; out.alpha_composite(b, (x + (CELL - w) // 2, y + (CELL - h) // 2))
    mp[i] = [n % COLS, n // COLS]
out.save(os.path.join(REPO, "assets/sprites/skills.png"))
json.dump({"cell": CELL, "map": mp}, open(os.path.join(REPO, "assets/sprites/skills.json"), "w"))
print("skills", out.size, len(mp))
