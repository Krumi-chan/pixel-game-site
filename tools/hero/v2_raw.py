#!/usr/bin/env python3
"""v2 raw ChatGPT sheet -> true-pixel sheet at the v2 scale (1 art pixel = 1 world pixel).

    python3 tools/hero/v2_raw.py RAW.png OUT.png [--cols 6 --rows 4] [--height 50 --ref 0,0] [--scale S]
                                 [--pal tools/hero/palette-v2.json [--ramps a,b] | --nopal] [--cell 108]

ChatGPT draws "pixel art" with soft pseudo-pixels of 2-3 image px, never a clean grid, so the sheet is resampled
with ONE global factor (never per frame, or sizes pop between frames):
  --scale S        image px per art px, or
  --height H --ref r,c   measure the drawing in cell (r, c) (0-based) and pick S so it is H art px tall
                   (the hero's idle-down cell with --height 50).
Steps: every raw pixel is snapped to the v2 palette first (so anti-aliased blends collapse to real colours), each
output pixel takes the most common colour of its S x S source area (transparent when mostly magenta), specks of
1-2 detached pixels are removed. Each cell is resampled on its own into an output cell of --cell px (default
round(cell/S)) with the same factor, so feet on the raw ground line stay on one output line in every cell.
"""
import argparse, json, os
from collections import Counter
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))

def is_bg(c):
    r, g, b = c[:3]
    return r > 150 and b > 140 and g < 110 and abs(r - b) < 90

def load_pal(path, only=None):
    j = json.load(open(path))
    out = []
    for name, ramp in j["ramps"].items():
        if only and name not in only: continue
        out += [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ramp]
    return sorted(set(out))

_lab = {}
def lab(c):  # sRGB -> CIE Lab (D65), cached
    if c not in _lab:
        v = [x / 255 for x in c[:3]]; v = [((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in v]
        X = (v[0] * .4124 + v[1] * .3576 + v[2] * .1805) / .95047; Y = v[0] * .2126 + v[1] * .7152 + v[2] * .0722
        Z = (v[0] * .0193 + v[1] * .1192 + v[2] * .9505) / 1.08883
        f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
        _lab[c] = (116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z)))
    return _lab[c]

def dist(a, b):  # Lab distance, hue errors weighted a bit more than lightness
    p, q = lab(tuple(a[:3])), lab(tuple(b[:3]))
    return (p[0] - q[0]) ** 2 + 1.5 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)

def bbox(p, x0, y0, w, h):
    xs, ys = [], []
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            if not is_bg(p[x, y]): xs.append(x); ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("raw"); ap.add_argument("out")
    ap.add_argument("--cols", type=int, default=6); ap.add_argument("--rows", type=int, default=4)
    ap.add_argument("--scale", type=float); ap.add_argument("--height", type=int); ap.add_argument("--ref", default="0,0")
    ap.add_argument("--pal", default=os.path.join(HERE, "palette-v2.json")); ap.add_argument("--nopal", action="store_true")
    ap.add_argument("--extra", help="comma list of extra #hex colours to allow (e.g. the accent's bright tones)")
    ap.add_argument("--ramps", help="comma list: snap only to these ramps of the palette (e.g. the hero's)")
    ap.add_argument("--colors", type=int, default=40, help="with --nopal: adaptive palette size")
    ap.add_argument("--cell", type=int); ap.add_argument("--keep-border", action="store_true")
    a = ap.parse_args()
    raw = Image.open(a.raw).convert("RGB"); W, H = raw.size; p = raw.load()
    RW, RH = W // a.cols, H // a.rows
    if a.scale: S = a.scale
    else:
        r, c = map(int, a.ref.split(","))
        b = bbox(p, c * RW, r * RH, RW, RH)
        S = (b[3] - b[1] + 1) / a.height
    C = a.cell or round(RW / S); CH = round(RH * C / RW)
    # snap every raw pixel to the palette (or an adaptive one) before resampling
    if a.nopal:
        fg = Image.new("RGB", (W, H)); fgp = fg.load()
        q = raw.quantize(a.colors, method=Image.MEDIANCUT).convert("RGB"); qp = q.load()
        snap = lambda x, y: qp[x, y]
    else:
        pal = load_pal(a.pal, a.ramps and a.ramps.split(",")); cache = {}
        if a.extra: pal += [tuple(int(h.strip()[i:i + 2], 16) for i in (1, 3, 5)) for h in a.extra.split(",")]
        def snap(x, y):
            k = p[x, y]
            if k not in cache: cache[k] = min(pal, key=lambda t: dist(t, k))
            return cache[k]
    out = Image.new("RGBA", (C * a.cols, CH * a.rows)); o = out.load()
    for r in range(a.rows):
        for c in range(a.cols):
            x0, y0 = c * RW, r * RH
            for oy in range(CH):
                for ox in range(C):
                    sx0, sy0 = x0 + ox * S, y0 + oy * S
                    cnt = Counter(); n = 0
                    for yy in range(int(sy0), min(y0 + RH, int(sy0 + S + .999))):
                        for xx in range(int(sx0), min(x0 + RW, int(sx0 + S + .999))):
                            n += 1
                            if not is_bg(p[xx, yy]): cnt[snap(xx, yy)] += 1
                    if n and sum(cnt.values()) * 2 >= n:
                        o[c * C + ox, r * CH + oy] = (*cnt.most_common(1)[0][0], 255)
    w, h = out.size; seen = set()
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not o[x, y][3]: continue
            comp = [(x, y)]; seen.add((x, y)); i = 0
            while i < len(comp):
                cx, cy = comp[i]; i += 1
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nn = (cx + dx, cy + dy)
                        if nn not in seen and 0 <= nn[0] < w and 0 <= nn[1] < h and o[nn][3]: seen.add(nn); comp.append(nn)
            if len(comp) <= 2:
                for xy in comp: o[xy] = (0, 0, 0, 0)
    if not a.keep_border:
        for y in range(h):
            for x in range(w):
                if x % C < 1 or x % C >= C - 1 or y % CH < 1 or y % CH >= CH - 1: o[x, y] = (0, 0, 0, 0)
    out.save(a.out)
    print(a.out, out.size, "scale %.3f" % S, "cell", (C, CH), len({c for c in out.getdata() if c[3]}), "colours")

main()
