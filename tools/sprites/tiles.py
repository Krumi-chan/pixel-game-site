#!/usr/bin/env python3
"""v2 world art pipeline: ChatGPT raw images -> true-pixel tiles, edge sets and prop atlases (1 art px = 1 world px).

    python3 tools/sprites/tiles.py pixelate RAW.png OUT.png [--block 4] [--colors 24]
        Finds the art-pixel grid (float size near --block, and offset) of a ChatGPT image and takes the most common colour
        of each cell. Magenta (#FF00FF-ish) becomes transparent and magenta-tinted edge pixels become outline.
    python3 tools/sprites/tiles.py seamless SWATCH.png OUT.png --size 64 [--count 4] [--seed 1]
        Cuts COUNT tiles of SIZE from a true-pixel swatch and makes each wrap (dithered cross-fade over the seam band),
        written side by side.
    python3 tools/sprites/tiles.py props RAW_OR_TRUE.png OUTDIR --names a,b,c [--block 4] [--min 40]
        Splits a magenta prop sheet into one trimmed PNG per prop (reading order: rows top to bottom, then left to right).
    python3 tools/sprites/tiles.py build tools/sprites/world/<area>.json
        Writes assets/tiles/<area>.png/.json and props-<area>.png/.json (format: assets/tiles/FORMAT.md, WORLD stream)
        from true-pixel sources: ground variants that tile in any order, face strips, liquid loops, a packed prop atlas
        (prop names in reading order; "campfire*4" = 4 animation frames; "-" skips a part; prop_info adds foot/flat).
"""
import argparse, os, random, math
from collections import Counter
from PIL import Image
import numpy as np


def is_key(rgb):
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    return (r > 190) & (b > 170) & (g < 90) & (abs(r - b) < 70)


def grid_score(a, k, ox, oy):
    """Mean within-block colour spread for block size k at offset (ox, oy); lower = better fit."""
    h, w = a.shape[:2]
    H, W = (h - oy) // k, (w - ox) // k
    v = a[oy:oy + H * k, ox:ox + W * k].reshape(H, k, W, k, 3).astype(np.int32)
    return float(np.abs(v - v.mean(axis=(1, 3), keepdims=True)).mean())


def find_grid(a, k):
    """Block size and offset. With k=0, the largest size whose best score is within 25% of size 2's (a 4 px grid
    also fits a 2 px grid, so the plain minimum would always pick the smallest)."""
    sub = a[: min(a.shape[0], 512), : min(a.shape[1], 512)]
    def best(kk): return min((grid_score(sub, kk, ox, oy), kk, ox, oy) for oy in range(kk) for ox in range(kk))
    if k: return best(k)[1:]
    b2 = best(2); pick = b2
    for kk in (3, 4, 6, 8):
        b = best(kk)
        if b[0] <= b2[0] * 1.25 + 1: pick = b
    return pick[1:]


def edge_signal(a, axis):
    """Colour-change energy between neighbouring columns (axis=1) or rows (axis=0), magenta areas ignored."""
    key = is_key(a)
    d = np.abs(np.diff(a.astype(np.int32), axis=axis)).sum(2)
    k = key[:, 1:] | key[:, :-1] if axis == 1 else key[1:] | key[:-1]
    d[k] = 0
    return d.sum(axis=0 if axis == 1 else 1).astype(float)


def _period_scores(sig, p):
    """Lowest change energy left inside cells for period p, and its offset."""
    n = len(sig); best = None
    for off in np.arange(0, p, 0.25):
        on = np.zeros(n, bool)
        pos = np.round(np.arange(off, n + 1, p)).astype(int) - 1
        on[pos[(pos >= 0) & (pos < n)]] = True
        sc = sig[~on].mean()
        if best is None or sc < best[0]: best = (sc, off)
    return best


def find_period(sigx, sigy, lo, hi):
    """One art-pixel size (float, searched in [lo, hi]) for both axes, plus an offset per axis: the colour should
    change only on grid lines, so the best grid leaves the least change energy inside cells. Keep the range narrow
    around the size asked of ChatGPT (2p and 3p also hit grid lines)."""
    sigx = sigx / (sigx.mean() or 1); sigy = sigy / (sigy.mean() or 1); best = None
    for p in np.arange(lo, hi, 0.01):
        sx, ox = _period_scores(sigx, p); sy, oy = _period_scores(sigy, p)
        if best is None or sx + sy < best[0]: best = (sx + sy, p, ox, oy)
    return best[1:]


def pixelate(raw, block=4, colors=0):
    a = np.asarray(Image.open(raw).convert("RGB"))
    # ChatGPT draws "4 x 4 blocks" at 3.9-4.1 px and drifts, so search a float size near the nominal one.
    nom = block or 4
    px, ox, oy = find_period(edge_signal(a, 1), edge_signal(a, 0), nom * .9, nom * 1.1); py = px
    h, w = a.shape[:2]; W, H = int((w - ox) // px), int((h - oy) // py)
    out = np.zeros((H, W, 4), np.uint8)
    xs = [(int(round(ox + i * px)), int(round(ox + (i + 1) * px))) for i in range(W)]
    ys = [(int(round(oy + j * py)), int(round(oy + (j + 1) * py))) for j in range(H)]
    for y, (y0, y1) in enumerate(ys):
        for x, (x0, x1) in enumerate(xs):
            blk = a[y0 + (y1 - y0 > 2): y1 - (y1 - y0 > 3), x0 + (x1 - x0 > 2): x1 - (x1 - x0 > 3)].reshape(-1, 3)  # inner part of the cell
            key = is_key(blk)
            if key.sum() * 2 >= len(blk): continue
            c = Counter(map(tuple, blk[~key])).most_common(1)[0][0]
            out[y, x] = (*c, 255)
    defringe(out)
    im = Image.fromarray(out)
    if colors:
        rgb = im.convert("RGB").quantize(colors, method=Image.MEDIANCUT).convert("RGB")
        q = np.asarray(rgb).copy(); al = out[..., 3:]
        im = Image.fromarray(np.concatenate([q, al], axis=2))
    return im, (round(float(px), 3), round(float(py), 3), float(ox), float(oy))


OUTLINE = (32, 20, 31)


def defringe(out, passes=2):
    """Opaque pixels touching transparency that carry a magenta tint (key colour bled into the edge) become the dark
    outline colour; pale tinted specks become transparent. In place on an RGBA uint8 array."""
    for _ in range(passes):
        op = out[..., 3] > 0
        p = np.pad(op, 1)
        edge = op & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        r, g, b = (out[..., i].astype(int) for i in range(3))
        tint = edge & (r > g + 35) & (b > g + 35)
        pale = tint & (r + g + b > 330)
        out[pale] = 0
        out[tint & ~pale] = (*OUTLINE, 255)
    # Strong magenta tint anywhere (key colour seen through small gaps in foliage) also becomes outline.
    r, g, b = (out[..., i].astype(int) for i in range(3))
    out[(out[..., 3] > 0) & (r > g + 60) & (b > g + 60) & (abs(r - b) < 60)] = (*OUTLINE, 255)


def make_seamless(src, size, rng, band=None):
    """Crop size+band from src at a random spot and fold the extra band back over the start with a dithered mask."""
    a = np.asarray(src.convert("RGBA"))
    band = band or max(6, size // 4)
    n = size + band
    h, w = a.shape[:2]
    y0, x0 = rng.randrange(0, h - n + 1), rng.randrange(0, w - n + 1)
    c = a[y0:y0 + n, x0:x0 + n].copy()
    # x: pixels in [0, band) take the wrapped pixels from [size, size+band) with probability falling across the band
    for i in range(band):
        p = 1 - (i + .5) / band
        m = np.array([rng.random() < p for _ in range(n)])
        c[m, i] = c[m, size + i]
    c = c[:, :size]
    for i in range(band):
        p = 1 - (i + .5) / band
        m = np.array([rng.random() < p for _ in range(size)])
        c[i, m] = c[size + i, m]
    return Image.fromarray(c[:size, :size])


def dither_mask(h, w, band, rng, wrapx=True, wrapy=True):
    """Probability of taking the variant pixel: 0 on the borders, 1 from `band` px inside, dithered in between."""
    m = np.ones((h, w), bool)
    for y in range(h):
        for x in range(w):
            d = min(min(x, w - 1 - x) if wrapx else band, min(y, h - 1 - y) if wrapy else band)
            if d < band: m[y, x] = d > 0 and rng.random() < (d + .5) / band
    return m


def variants(src, box, tw, th, n, rng, wrapx=True, wrapy=True):
    """n tiles of tw x th cut from box of src. Tile 0 is made seamless; the others keep tile 0's border band and take
    their own centre (dithered blend), so every variant tiles with every other in any order."""
    x0, y0, w, h = box
    reg = src.crop((x0, y0, x0 + w, y0 + h)).convert("RGBA")
    a = np.asarray(reg)
    band = max(3, min(tw, th) // 6)
    def crop(ix, iy, cw, ch):
        return a[iy:iy + ch, ix:ix + cw].copy()
    # base: crop tw+band (x) / th+band (y) and fold the extra band over the start
    bw, bh = tw + (band if wrapx else 0), th + (band if wrapy else 0)
    bx, by = rng.randrange(0, w - bw + 1), rng.randrange(0, h - bh + 1)
    c = crop(bx, by, bw, bh)
    if wrapx:
        for i in range(band):
            m = np.array([rng.random() < 1 - (i + .5) / band for _ in range(bh)]); c[m, i] = c[m, tw + i]
        c = c[:, :tw]
    if wrapy:
        for i in range(band):
            m = np.array([rng.random() < 1 - (i + .5) / band for _ in range(tw)]); c[i, m] = c[th + i, m]
        c = c[:th]
    out = [c]
    for _ in range(n - 1):
        v = crop(rng.randrange(0, w - tw + 1), rng.randrange(0, h - th + 1), tw, th)
        m = dither_mask(th, tw, band + 2, rng, wrapx, wrapy)
        t = c.copy(); t[m] = v[m]; out.append(t)
    return [Image.fromarray(o) for o in out]


def liquid_frames(tile, n=4):
    """n frames of a seamless tile scrolled diagonally by size/n px per frame: a perfect loop."""
    a = np.asarray(tile.convert("RGBA")); t = a.shape[0]
    return [Image.fromarray(np.roll(np.roll(a, i * t // n, axis=1), i * t // (2 * n), axis=0)) for i in range(n)]


def shelf_pack(items, width=1024):
    """items: [(key, w, h)] -> {key: (x, y)}, total height. Tallest first, rows left to right."""
    pos, x, y, rowh = {}, 0, 0, 0
    for k, w, h in sorted(items, key=lambda i: -i[2]):
        if x + w > width: x, y, rowh = 0, y + rowh, 0
        pos[k] = (x, y); x += w + 1; rowh = max(rowh, h + 1)
    return pos, y + rowh


def build(cfg_path):
    import json
    cfg = json.load(open(cfg_path)); area = cfg["area"]
    src = os.path.expanduser(cfg["src"]); rng = random.Random(cfg.get("seed", 1)); T = 32
    out_dir = os.path.expanduser(cfg.get("out", "")) or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "tiles")
    img = lambda f: Image.open(os.path.join(src, f)).convert("RGBA")
    def box(g):  # an int box = the bbox of that swatch (reading order) shrunk by 4 px
        if not isinstance(g["box"], int): return g["box"]
        x, y, w, h = split_props(img(g["file"]), [], 400)[g["box"]][2]
        return [x + 4, y + 4, w - 8, h - 8]
    cells, js = [], {"tile": T, "ground": {}, "face": {}, "anim": {}}
    # Layout: one row per ground role (4 cols), faces from col 4 on (2 rows tall each), liquids in their own rows.
    row = 0
    for role, g in cfg.get("ground", {}).items():
        ts = variants(img(g["file"]), box(g), T, T, g.get("n", 4), rng)
        js["ground"][role] = []
        for i, t in enumerate(ts): cells.append((t, i, row)); js["ground"][role].append([i, row])
        row += 1
    for role, g in cfg.get("anim", {}).items():
        base = variants(img(g["file"]), box(g), T, T, 1, rng)[0]
        js["anim"][role] = {"cells": [], "ms": g.get("ms", 180)}
        for i, t in enumerate(liquid_frames(base)): cells.append((t, i, row)); js["anim"][role]["cells"].append([i, row])
        row += 1
    col = 4
    for role, g in cfg.get("face", {}).items():
        h = g.get("h", 64)
        ts = variants(img(g["file"]), box(g), T, h, g.get("n", 3), rng, wrapx=True, wrapy=False)
        js["face"][role] = {"cells": [], "h": h}
        for t in ts:
            for k in range(h // T): cells.append((t.crop((0, k * T, T, k * T + T)), col, k))
            js["face"][role]["cells"].append([col, 0]); col += 1
    if cfg.get("dim"):  # darken toward the bible's value band; shadows drift cooler (blue/plum)
        k = cfg["dim"]
        for i, (t, c, r) in enumerate(cells):
            a = np.asarray(t).astype(float); rgb = a[..., :3] * k
            rgb[..., 2] += (1 - k) * 18; rgb[..., 1] -= (1 - k) * 4
            a[..., :3] = np.clip(rgb, 0, 255); cells[i] = (Image.fromarray(a.astype(np.uint8)), c, r)
    W = max(c for _, c, _ in cells) + 1; H = max(r for _, _, r in cells) + 1
    sheet = Image.new("RGBA", (W * T, H * T))
    for t, c, r in cells: sheet.paste(t, (c * T, r * T))
    sheet.save(os.path.join(out_dir, area + ".png")); json.dump(js, open(os.path.join(out_dir, area + ".json"), "w"), indent=1)
    print(area, sheet.size, list(js["ground"]), list(js["face"]), list(js["anim"]))
    # Props
    if cfg.get("props"):
        frames = {}  # name -> list of images
        for sh in cfg["props"]:
            im = img(sh["file"])
            parts = split_props(im, [], sh.get("min", 40), sh.get("gap", 3), sh.get("foot", False))
            names = []
            for n in sh["names"]:
                k = n.split("*"); names += [k[0]] * (int(k[1]) if len(k) > 1 else 1)
            if len(parts) != len(names): print(f"  WARNING {sh['file']}: {len(parts)} parts, {len(names)} names")
            for nm, (_, p, _) in zip(names, parts):
                if nm != "-": frames.setdefault(nm, []).append(p)
        items, meta = [], {}
        for nm, fr in frames.items():
            w = max(f.width for f in fr); h = max(f.height for f in fr)
            strip = Image.new("RGBA", (w * len(fr), h))
            for i, f in enumerate(fr): strip.paste(f, (i * w + (w - f.width) // 2, h - f.height))
            items.append((nm, strip.width, strip.height)); meta[nm] = (strip, w, h, len(fr))
        pos, ph = shelf_pack(items)
        atlas = Image.new("RGBA", (1024 if len(items) > 1 else items[0][1], ph)); pj = {}
        info = cfg.get("prop_info", {})
        for nm, (x, y) in pos.items():
            strip, w, h, n = meta[nm]; atlas.paste(strip, (x, y))
            al = np.asarray(strip.crop((0, 0, w, h)))[..., 3] > 0
            ys = np.where(al.any(axis=1))[0]; ay = int(ys[-1])
            xs = np.where(al[max(0, ay - 3):ay + 1].any(axis=0))[0]; ax = int((xs[0] + xs[-1]) // 2)
            e = {"x": x, "y": y, "w": w, "h": h, "ax": ax, "ay": ay}
            e.update(info.get(nm, {}))
            if n > 1: e.setdefault("frames", n); e.setdefault("ms", 120)
            pj[nm] = e
        atlas = atlas.crop((0, 0, atlas.width, max(1, ph)))
        atlas.save(os.path.join(out_dir, f"props-{area}.png")); json.dump(pj, open(os.path.join(out_dir, f"props-{area}.json"), "w"), indent=1)
        print("props", atlas.size, sorted(pj))


def split_props(im, names, min_px=40, gap=3, foot=False):
    a = np.asarray(im.convert("RGBA")); op = a[..., 3] > 0
    h, w = op.shape
    # Grow by `gap` so detached bits of one prop (leaves, sparks) stay with it.
    g = op.copy()
    for _ in range(gap):
        p = np.pad(g, 1); g = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    lab = np.zeros((h, w), np.int32); n = 0; boxes = []
    for y in range(h):
        for x in range(w):
            if g[y, x] and not lab[y, x]:
                n += 1; st = [(y, x)]; lab[y, x] = n; x0 = x1 = x; y0 = y1 = y; cnt = 0
                while st:
                    cy, cx = st.pop(); cnt += op[cy, cx]
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        yy, xx = cy + dy, cx + dx
                        if 0 <= yy < h and 0 <= xx < w and g[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = n; st.append((yy, xx))
                if cnt >= min_px: boxes.append((y0, x0, y1, x1, n))
    # Reading order: group into rows by vertical centre.
    if foot:  # rows share a baseline: group by bottom edge (tall smoke etc. does not split a row)
        boxes.sort(key=lambda b: b[2]); rows = []
        for b in boxes:
            if rows and b[2] - rows[-1][0][2] < 16: rows[-1].append((*b, 0))
            else: rows.append([(*b, 0)])
        boxes = []
    else: boxes.sort(key=lambda b: (b[0] + b[2]) / 2)
    rows = rows if foot else []
    for b in boxes:
        if rows and abs((b[0] + b[2]) / 2 - rows[-1][-1][5]) < (b[2] - b[0]) / 2 + 8: rows[-1].append((*b, rows[-1][-1][5]))
        else: rows.append([(*b, (b[0] + b[2]) / 2)])
    order = [b for r in rows for b in sorted(r, key=lambda b: b[1])]
    out = []
    for i, (y0, x0, y1, x1, n, _) in enumerate(order):
        c = a[y0:y1 + 1, x0:x1 + 1].copy(); c[lab[y0:y1 + 1, x0:x1 + 1] != n] = 0
        out.append((names[i] if i < len(names) else f"prop{i}", Image.fromarray(c), (x0, y0, x1 - x0 + 1, y1 - y0 + 1)))
    return out


def main():
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("pixelate"); p.add_argument("raw"); p.add_argument("out"); p.add_argument("--block", type=float, default=4); p.add_argument("--colors", type=int, default=0)
    p = sp.add_parser("seamless"); p.add_argument("src"); p.add_argument("out"); p.add_argument("--size", type=int, default=64); p.add_argument("--count", type=int, default=4); p.add_argument("--seed", type=int, default=1)
    p = sp.add_parser("props"); p.add_argument("src"); p.add_argument("outdir"); p.add_argument("--names", default=""); p.add_argument("--block", type=int, default=0); p.add_argument("--min", type=int, default=40); p.add_argument("--gap", type=int, default=3)
    p = sp.add_parser("build"); p.add_argument("cfg")
    a = ap.parse_args()
    if a.cmd == "pixelate":
        im, g = pixelate(a.raw, a.block, a.colors); im.save(a.out); print(a.out, im.size, "block/offset", g)
    elif a.cmd == "seamless":
        rng = random.Random(a.seed); src = Image.open(a.src)
        tiles = [make_seamless(src, a.size, rng) for _ in range(a.count)]
        sheet = Image.new("RGBA", (a.size * a.count, a.size))
        for i, t in enumerate(tiles): sheet.paste(t, (i * a.size, 0))
        sheet.save(a.out); print(a.out, sheet.size)
    elif a.cmd == "props":
        im = pixelate(a.src, a.block)[0] if a.block else Image.open(a.src)
        os.makedirs(a.outdir, exist_ok=True)
        for n, p, _ in split_props(im, [s for s in a.names.split(",") if s], a.min, a.gap):
            p.save(os.path.join(a.outdir, n + ".png")); print(n, p.size)
    elif a.cmd == "build":
        build(a.cfg)


if __name__ == "__main__":
    main()
