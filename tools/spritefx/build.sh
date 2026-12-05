#!/bin/sh
# General game effects from the spritefx specs in tools/spritefx/specs/ -> assets/fx/<name>.png + assets/fx/spritefx.json.
#   sh tools/spritefx/build.sh [spec ...]        (SPRITEFX=<skill dir>, default ~/.claude/skills/spritefx)
# Each spec is built with `fx build` (validate, render, audit; it stops on any audit fault), then its
# palette-locked strip is copied into assets/fx/ and listed in the manifest (frame size, frames, fps, pivot).
set -e
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
SFX=${SPRITEFX:-$HOME/.claude/skills/spritefx}
OUT=${TMPDIR:-/tmp}/er-spritefx
SPECS=${*:-$ROOT/tools/spritefx/specs/*.json}
for s in $SPECS; do
  (cd "$SFX" && .venv/bin/python -m fx build "$s" --out "$OUT" | tail -1)
  n=$(basename "$s" .json); cp "$OUT/$n/sheets/$n.png" "$ROOT/assets/fx/$n.png"
done
python3 - "$ROOT" "$OUT" <<'PY'
import json, sys, os, glob
root, out = sys.argv[1:3]
man = {}
for spec in sorted(glob.glob(f"{root}/tools/spritefx/specs/*.json")):
    n = os.path.basename(spec)[:-5]; p = f"{out}/{n}/sheets/{n}.json"
    if not os.path.exists(p): continue
    j = json.load(open(p))
    man[n] = {"id": n, "file": f"assets/fx/{n}.png", "w": j["frame_size"][0], "h": j["frame_size"][1], "cols": len(j["frames"]),
              "frames": len(j["frames"]), "fps": j["fps"], "loop": j["loop"], "pivot": j["anchor"], "speed": 1, "act": None}
json.dump(man, open(f"{root}/assets/fx/spritefx.json", "w"), indent=1)
print(len(man), "spritefx sheets")
PY
