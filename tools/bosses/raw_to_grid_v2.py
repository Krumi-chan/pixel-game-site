#!/usr/bin/env python3
"""v2 (1 art px = 1 world px): ChatGPT raw sheet (1536x1024, 6x4 cells of 256 on #FF00FF, 1-px art) -> crisp transparent grid.

    python3 tools/bosses/raw_to_grid_v2.py RAW.png OUT.png [--colors 40] [--pal other.png ...] [--rows 4 --cols 6]

Keys out magenta and its blended fringe, quantizes to one palette for the whole sheet (no dither) or snaps to the
palette of --pal sheets (keeps several sheets of one boss in the same colours), drops specks, then re-seats every
drawing in its 256 px cell: each blob goes to the cell holding most of it, and a row's feet line is the median of
its frames' lowest pixels (so rows that the model drew a little high or low still line up). Output: same size as the
input, transparent, ready for pack_grid.py with "cell": 256.
"""
import argparse
import numpy as np
from PIL import Image

def dilate(m):
    o = m.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o

def label(m):
    """8-connected components: (labels array, list of (ys, xs) per component)."""
    H, W = m.shape; lab = np.zeros((H, W), np.int32); comps = []
    idx = np.flatnonzero(m); flat = m.ravel()
    for start in idx:
        if lab.flat[start]: continue
        n = len(comps) + 1; stack = [start]; lab.flat[start] = n; got = []
        while stack:
            v = stack.pop(); got.append(v); y, x = divmod(v, W)
            for dy in (-1, 0, 1):
                yy = y + dy
                if yy < 0 or yy >= H: continue
                for dx in (-1, 0, 1):
                    xx = x + dx
                    if 0 <= xx < W:
                        u = yy * W + xx
                        if flat[u] and not lab.flat[u]: lab.flat[u] = n; stack.append(u)
        g = np.array(got); comps.append((g // W, g % W))
    return lab, comps

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("raw"); ap.add_argument("out")
    ap.add_argument("--colors", type=int, default=40); ap.add_argument("--pal", nargs="*", default=[])
    ap.add_argument("--rows", type=int, default=4); ap.add_argument("--cols", type=int, default=6)
    ap.add_argument("--scale", type=float, help="raw px per art px (one factor per boss: write it in NOTES.md)")
    ap.add_argument("--height", type=int); ap.add_argument("--ref", default="0,0", help="with --height: cell r,c whose drawing becomes H art px tall")
    ap.add_argument("--fx", action="store_true", help="effects sheet: no feet line, frames stay where drawn (anchor at the cell centre)")
    a = ap.parse_args()
    im = np.asarray(Image.open(a.raw).convert("RGB")).astype(int); H, W, _ = im.shape
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    bg = (r > 150) & (b > 140) & (g < 110) & (np.abs(r - b) < 90)
    # Fringe: magenta-tinted pixels next to the background (anti-aliased edge), peeled in 3 rounds.
    for _ in range(3):
        near = dilate(bg)
        pinkish = (r - g > 45) & (b - g > 35) & (np.abs(r - b) < 110)
        nb = bg | (near & pinkish)
        if (nb == bg).all(): break
        bg = nb
    fg = ~bg
    # Specks: components under 6 px.
    lab, comps = label(fg)
    for ys, xs in comps:
        if len(ys) < 6: fg[ys, xs] = False
    rgb = Image.fromarray(im.astype(np.uint8))
    if a.pal:
        pal = sorted({c[:3] for f in a.pal for c in Image.open(f).convert("RGBA").getdata() if c[3] > 128})
        P = np.array(pal); flat = im[fg]
        d = ((flat[:, None, :] - P[None]) ** 2 * np.array([3, 4, 2])).sum(2)
        out_rgb = np.zeros_like(im); out_rgb[fg] = P[d.argmin(1)]
    else:
        # Glowing accent pixels (saturated and bright) get their own small palette so median cut cannot wash them out.
        mx, mn = im.max(2), im.min(2); acc = fg & (mx - mn > 80) & (mx > 140)
        out_rgb = np.zeros_like(im)
        for m, k in ((fg & ~acc, a.colors - 10), (acc, 10)):
            if not m.any(): continue
            px = im[m].astype(np.uint8)[None]  # 1 x N strip
            q = Image.fromarray(px).quantize(k, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
            out_rgb[m] = np.asarray(q)[0]
    rgba = np.zeros((H, W, 4), np.uint8); rgba[..., :3] = out_rgb; rgba[..., 3] = fg * 255
    # Re-seat: assign blobs to cells, align feet per row.
    ch, cw = H // a.rows, W // a.cols
    lab, comps = label(fg)
    cells = {}
    for ys, xs in comps:
        rr = np.clip(ys // ch, 0, a.rows - 1); cc = np.clip(xs // cw, 0, a.cols - 1)
        k = np.bincount(rr * a.cols + cc).argmax(); cells.setdefault(k, []).append((ys, xs))
    out = np.zeros_like(rgba)
    lows = {}
    for k, blobs in cells.items():
        ys = np.concatenate([bl[0] for bl in blobs]); lows[k] = ys.max()
    for row in range(a.rows):
        ks = [k for k in cells if k // a.cols == row]
        if not ks: continue
        feet = int(np.median([lows[k] - row * ch for k in ks]))
        for k in ks:
            ys = np.concatenate([bl[0] for bl in cells[k]]); xs = np.concatenate([bl[1] for bl in cells[k]])
            c = k % a.cols
            if a.fx:
                dy = 0  # effects keep the model's in-cell placement (a tattering smear must not jump); anchor = cell centre
            else:
                dy = row * ch + (ch - 30) - (row * ch + feet)  # whole row moved so its median feet sit 30 px above the cell bottom
            dx = 0
            ny, nx = ys + dy, xs + dx
            ok = (ny >= row * ch) & (ny < row * ch + ch) & (nx >= c * cw) & (nx < c * cw + cw)
            out[ny[ok], nx[ok]] = rgba[ys[ok], xs[ok]]
    S = a.scale or 1.0
    if a.height:
        r0, c0 = map(int, a.ref.split(",")); al = out[r0 * ch:(r0 + 1) * ch, c0 * cw:(c0 + 1) * cw, 3] > 0
        ys = np.nonzero(al.any(1))[0]; S = (ys.max() - ys.min() + 1) / a.height
    if S != 1.0:
        # One global factor: each output px = most common opaque colour of its S x S source area (transparent if mostly empty).
        C = round(cw / S); CHh = round(ch * C / cw); res = np.zeros((CHh * a.rows, C * a.cols, 4), np.uint8)
        for row in range(a.rows):
            for col in range(a.cols):
                y0, x0 = row * ch, col * cw
                for oy in range(CHh):
                    sy0 = y0 + int(oy * S); sy1 = min(y0 + ch, y0 + int((oy + 1) * S + .999))
                    for ox in range(C):
                        sx0 = x0 + int(ox * S); sx1 = min(x0 + cw, x0 + int((ox + 1) * S + .999))
                        blk = out[sy0:sy1, sx0:sx1].reshape(-1, 4); op = blk[blk[:, 3] > 0]
                        if len(op) * 2 >= len(blk) and len(op):
                            v, cnt = np.unique(op.view(np.uint32), return_counts=True)
                            res[row * CHh + oy, col * C + ox] = np.frombuffer(v[cnt.argmax()].tobytes(), np.uint8)
        out = res
    Image.fromarray(out).save(a.out)
    print("scale %.3f cell %d" % (S, round(cw / S)), end=" ")
    print(a.out, (W, H), len({tuple(p) for p in out[out[..., 3] > 0][:, :3]}), "colours")

main()
