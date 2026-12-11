#!/usr/bin/env python3
"""Pack a v2 enemy/NPC sheet (true pixels, 6 x 4 equal cells, output of tools/hero/v2_raw.py) into assets/sprites/.

    python3 tools/sprites/pack-v2-enemy.py ID SHEET.png [--rows idle:4,move:4,attack:4,hurt:2+death:4] [--ms ...]

Rows of the sheet, left to right; "hurt:2+death:4" = one sheet row holding two animations. Every frame is cut to one
common box (the union of all frames' opaque pixels, so nothing pops), written as a row per animation to
assets/sprites/<ID>.png, and sprites.json gets {"file", "fw", "fh", "anims", "anchor", "px": 1}. The anchor is the
feet point of idle frame 0 (bbox centre x, lowest opaque row), or --anchor x,y (floating enemies hover above it).
"""
import argparse, json, os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MS = {"idle": 220, "move": 110, "attack": 110, "hurt": 90, "death": 110}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id"); ap.add_argument("sheet")
    ap.add_argument("--rows", default="idle:4,move:4,attack:4,hurt:2+death:4")
    ap.add_argument("--cols", type=int, default=6); ap.add_argument("--nrows", type=int, default=4)
    ap.add_argument("--anchor", default="")
    a = ap.parse_args()
    im = Image.open(a.sheet).convert("RGBA"); cw, ch = im.width // a.cols, im.height // a.nrows
    anims = []  # (name, [frames])
    for r, spec in enumerate(a.rows.split(",")):
        c = 0
        for part in spec.split("+"):
            name, n = part.split(":"); n = int(n)
            anims.append((name, [im.crop(((c + i) * cw, r * ch, (c + i + 1) * cw, (r + 1) * ch)) for i in range(n)]))
            c += n
    boxes = [f.getbbox() for _, fr in anims for f in fr]
    if None in boxes: raise SystemExit("empty frame in " + a.sheet)
    x0 = min(b[0] for b in boxes); y0 = min(b[1] for b in boxes); x1 = max(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
    fw, fh = x1 - x0, y1 - y0; n = max(len(fr) for _, fr in anims)
    out = Image.new("RGBA", (fw * n, fh * len(anims)))
    for r, (_, fr) in enumerate(anims):
        for i, f in enumerate(fr): out.paste(f.crop((x0, y0, x1, y1)), (i * fw, r * fh))
    b = anims[0][1][0].getbbox()
    anchor = [int(v) for v in a.anchor.split(",")] if a.anchor else [(b[0] + b[2]) // 2 - x0, b[3] - 1 - y0]
    path = f"assets/sprites/{a.id}.png"; out.save(os.path.join(ROOT, path))
    jp = os.path.join(ROOT, "assets/sprites/sprites.json"); j = json.load(open(jp))
    j[a.id] = {"file": path, "fw": fw, "fh": fh,
               "anims": {nm: {"row": r, "frames": len(fr), "ms": MS.get(nm, 120)} for r, (nm, fr) in enumerate(anims)},
               "anchor": anchor, "px": 1}
    json.dump(j, open(jp, "w"), indent=2)
    print(a.id, (fw, fh), "anchor", anchor, [f"{nm}:{len(fr)}" for nm, fr in anims])


if __name__ == "__main__":
    main()
