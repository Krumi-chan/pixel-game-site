#!/usr/bin/env python3
"""ChatGPT raw sheet (1536x1024, 6x4 cells of 256 on #FF00FF, art pixels ~2x2) -> true-pixel transparent grid (768x512, 128 cells).

    python3 tools/bosses/raw_to_grid.py RAW.png OUT.png [--pal sheet.png ...] [--colors 32]

Each 2x2 block takes its most common non-magenta colour (a block that is mostly magenta becomes transparent).
--pal: snap every colour to the palette of these existing sheets (keeps the boss's colours); otherwise an adaptive
palette of --colors. Specks of 1-2 detached pixels are removed. Output is ready for pack_grid.py.
"""
import sys, argparse
from collections import Counter
from PIL import Image

def is_bg(c): r, g, b = c[:3]; return r > 150 and b > 140 and g < 110 and abs(r - b) < 90

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("raw"); ap.add_argument("out"); ap.add_argument("--pal", nargs="*", default=[]); ap.add_argument("--colors", type=int, default=32)
    a = ap.parse_args()
    raw = Image.open(a.raw).convert("RGB"); W, H = raw.size; p = raw.load()
    out = Image.new("RGBA", (W // 2, H // 2)); q = out.load()
    for y in range(H // 2):
        for x in range(W // 2):
            cs = [p[2 * x + dx, 2 * y + dy] for dy in (0, 1) for dx in (0, 1)]
            fg = [c for c in cs if not is_bg(c)]
            if len(fg) >= 2: q[x, y] = (*Counter(fg).most_common(1)[0][0], 255)
    rgb = out.convert("RGB")
    if a.pal:
        pal = sorted({c[:3] for f in a.pal for c in Image.open(f).convert("RGBA").getdata() if c[3] > 128})
        cache = {}
        def snap(c):
            if c not in cache: cache[c] = min(pal, key=lambda t: (t[0] - c[0]) ** 2 * 3 + (t[1] - c[1]) ** 2 * 4 + (t[2] - c[2]) ** 2 * 2)
            return cache[c]
        for y in range(H // 2):
            for x in range(W // 2):
                if q[x, y][3]: q[x, y] = (*snap(q[x, y][:3]), 255)
    else:
        qq = rgb.quantize(a.colors, method=Image.MEDIANCUT).convert("RGB"); qp = qq.load()
        for y in range(H // 2):
            for x in range(W // 2):
                if q[x, y][3]: q[x, y] = (*qp[x, y], 255)
    # Drop detached specks (8-connected components of 1-2 px) and clear a 2 px border in every 128 cell.
    w, h = out.size; seen = set()
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not q[x, y][3]: continue
            comp = [(x, y)]; seen.add((x, y)); i = 0
            while i < len(comp):
                cx, cy = comp[i]; i += 1
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        n = (cx + dx, cy + dy)
                        if n not in seen and 0 <= n[0] < w and 0 <= n[1] < h and q[n][3]: seen.add(n); comp.append(n)
            if len(comp) <= 2:
                for xy in comp: q[xy] = (0, 0, 0, 0)
    for y in range(h):
        for x in range(w):
            if x % 128 < 2 or x % 128 > 125 or y % 128 < 2 or y % 128 > 125: q[x, y] = (0, 0, 0, 0)
    out.save(a.out); print(a.out, out.size, len({c for c in out.getdata() if c[3]}), "colours")

main()
