#!/usr/bin/env python3
"""Pack the overnight boss sheets (transparent PNG grids, true pixels) into a game atlas.

    python3 tools/bosses/pack_grid.py tools/bosses/grid-keys.json

The overnight art (art-raw/bosses/NOTES.md) is a different format from build.py's painted 256 px magenta sheets:
transparent background, equal square cells (128 px), 1 art pixel = 1 image pixel. This script cuts those cells and,
for any sequence the new art does not cover yet, copies the frame from the boss's current atlas (keep).

Config (JSON):
  out:   "assets/sprites/bosses/keys-2011"          (writes .png and .json)
  wpp:   1 for v2 art (1 art px = 1 world px; copied into the atlas JSON, the game then ignores the boss's old scale)
  src:   folder of the sheets
  keep:  {"atlas": "assets/sprites/bosses/keys-2011", "seqs": ["kb-hover", ...], "sc": 0.4375}
         sequences copied from the current atlas, drawn at sc x the boss scale (old art was painted at another size);
         "seqs": "*" copies every sequence the new sheets do not cover, and without "sc" each keeps its own sc
  sheets: [{"file": "keys-body.png", "cell": 128, "base": 112, "rows": [["idle", 0, [0,1,2,3,4,5]], ...]}]
         a row entry is [sequence, row, [columns]] or [sequence, row, [columns], {"hue": -30}] (hue shift in degrees, for
         a recoloured copy such as the red enraged minions; {"sc": 0.5} draws the sequence at that times the boss scale,
         for effects sized apart from the body; {"drop": 100} blanks everything under the first empty row at or below y 100,
         for a baked shadow the game already draws); "base": the feet line in the cell (number), or "f0" to use the
         lowest opaque pixel of the row's first listed frame. The anchor x is the cell centre, or "ax" (px) when the
         body sits off-centre (a long scythe or tail on one side).
Frame format (same as build.py): [x, y, w, h, ox, oy, fx, fy] in source px; (ox, oy) top-left from the anchor,
(fx, fy) the front point (rightmost opaque pixel, at its middle height) from the anchor.
"""
import json, sys, os
from PIL import Image

def drop_below_gap(im, y0):
    """Blank everything under the first empty pixel row at or below y0 (a baked ground shadow the game draws itself)."""
    a = im.getchannel("A"); w, h = im.size
    for y in range(y0, h):
        if not any(a.getpixel((x, y)) > 8 for x in range(w)):
            im = im.copy(); im.paste((0, 0, 0, 0), (0, y, w, h)); return im
    return im

def bbox_front(im):
    a = im.getchannel("A"); bb = a.getbbox()
    if not bb: return None, None
    x1 = bb[2] - 1; ys = [y for y in range(bb[1], bb[3]) if a.getpixel((x1, y)) > 0]
    return bb, (x1, ys[len(ys) // 2] if ys else (bb[1] + bb[3]) // 2)

def shift(im, deg):
    if not deg: return im
    a = im.getchannel("A"); h, sat, v = im.convert("RGB").convert("HSV").split()
    h = h.point(lambda x: int(x + deg * 256 / 360) % 256); sat = sat.point(lambda x: min(255, int(x * 1.2)))
    out = Image.merge("HSV", (h, sat, v)).convert("RGBA"); out.putalpha(a); return out

def main(cfg_path):
    cfg = json.load(open(cfg_path)); root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(cfg_path))))
    frames = {}  # seq -> list of (image, ox, oy, fx, fy)
    rsc = {}  # seq -> draw scale from a row's {"sc": k}
    for sh in cfg["sheets"]:
        im = Image.open(os.path.join(os.path.expanduser(cfg["src"]), sh["file"])).convert("RGBA"); c = sh["cell"]
        for seq, row, cols, *opt in sh["rows"]:
            hue = (opt[0] if opt else {}).get("hue", 0)
            if opt and "sc" in opt[0]: rsc[seq] = opt[0]["sc"]
            drop = (opt[0] if opt else {}).get("drop")
            base = sh.get("base", c - 8)
            if base == "f0":
                cell = im.crop((cols[0] * c, row * c, cols[0] * c + c, row * c + c)); bb, _ = bbox_front(cell); base = bb[3] if bb else c - 8
            out = frames.setdefault(seq, [])
            for col in cols:
                cell = im.crop((col * c, row * c, col * c + c, row * c + c))
                if drop: cell = drop_below_gap(cell, drop)
                bb, fr = bbox_front(cell)
                if not bb: out.append(out[-1] if out else None); continue
                ax, ay = sh.get("ax", c // 2), base
                out.append((shift(cell.crop(bb), hue), bb[0] - ax, bb[1] - ay, fr[0] - ax, fr[1] - ay))
    sc = dict(rsc)
    keep = cfg.get("keep")
    if keep:
        kj = json.load(open(os.path.join(root, keep["atlas"] + ".json"))); kim = Image.open(os.path.join(root, keep["atlas"] + ".png")).convert("RGBA")
        for seq in (kj["seq"] if keep["seqs"] == "*" else keep["seqs"]):
            if seq in frames or seq not in kj["seq"]: continue
            frames[seq] = [(kim.crop((x, y, x + w, y + h)), ox, oy, fx, fy) for x, y, w, h, ox, oy, fx, fy in kj["seq"][seq]]
            k = keep.get("sc", (kj.get("sc") or {}).get(seq, 1))
            if k != 1: sc[seq] = k
    # Shelf packing, widest atlas 2048.
    items = [(s, i, f) for s, L in frames.items() for i, f in enumerate(L) if f]
    order = sorted(items, key=lambda t: -t[2][0].size[1]); W = 2048; x = y = shelf = 0; pos = {}
    for s, i, f in order:
        w, h = f[0].size
        if x + w + 1 > W: x, y, shelf = 0, y + shelf + 1, 0
        pos[(s, i)] = (x, y); x += w + 1; shelf = max(shelf, h)
    H = y + shelf + 1; atlas = Image.new("RGBA", (W, H))
    seqs = {}
    for s, L in frames.items():
        seqs[s] = []
        for i, f in enumerate(L):
            if not f: continue
            px, py = pos[(s, i)]; atlas.paste(f[0], (px, py)); w, h = f[0].size
            seqs[s].append([px, py, w, h, f[1], f[2], f[3], f[4]])
    out = os.path.join(root, cfg["out"]); atlas.save(out + ".png", optimize=True)
    meta = {"file": cfg["out"] + ".png", "atkScale": 1.0, "sc": sc, "seq": seqs}
    if "wpp" in cfg: meta["wpp"] = cfg["wpp"]  # v2: world px per art px (1)
    json.dump(meta, open(out + ".json", "w"), separators=(",", ":"))
    print(f"{out}.png {W}x{H}, {len(seqs)} sequences, {sum(len(v) for v in seqs.values())} frames")

if __name__ == "__main__":
    main(sys.argv[1])
