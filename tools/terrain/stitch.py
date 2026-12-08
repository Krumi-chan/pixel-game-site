"""Stitch the 64 independently redrawn map sections into one seamless map.

Usage: python3 tools/terrain/stitch.py <map-redraw-calm-64 folder> [--debug]

Each section was generated with a 12 source-pixel overlap into its neighbours (original-generations/,
boxes in manifest.json). Every section is sampled onto the shared 4096 x 4096 art-pixel grid (nearest,
like the pack's own export), then:
  1. each join is cut along the path where the two neighbours agree most (minimum-error cut through the overlap),
  2. colour is blended across the cuts in a multi-band pyramid: broad tone differences fade out over ~64 art px,
     while the pixel detail stays from one section only (no ghosting),
  3. the result is snapped back to the pack's 256-colour palette, with no dithering.
Writes assets/map/R1C1..R8C8.png: 1024 x 1024 each, every art pixel a 2 x 2 block. With --debug also writes
tools/terrain/stitched-4096.png and the cut map tools/terrain/stitch-cuts.png.
Run it from the repo root. Needs numpy and Pillow.
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image

P = Path(sys.argv[1]).expanduser()
OUT = Path(__file__).resolve().parents[2]
DEBUG = '--debug' in sys.argv
N, C, A = 8, 512, 4096               # grid, art px per section core, art px per map side
BAND = 32                            # cut search: art px either side of each core boundary (overlap data reaches ~39)
PAD = 64                             # local working margin around each core for the pyramid
LEVELS = 6
man = {t['id']: t for t in json.loads((P / 'manifest.json').read_text())['tiles']}

# ---- 1. Every section on the 4096 grid, padded by edge extension beyond its real data ----
tiles = {}
for r in range(N):
    for c in range(N):
        t = man[f'R{r + 1}C{c + 1}']
        b, k = t['source_crop_box'], t['source_core_box']
        sx, sy = C / (k[2] - k[0]), C / (k[3] - k[1])
        w, h = round((b[2] - b[0]) * sx), round((b[3] - b[1]) * sy)
        ox, oy = c * C - round((k[0] - b[0]) * sx), r * C - round((k[1] - b[1]) * sy)   # data origin on the grid
        raw = Image.open(P / 'original-generations' / f"{t['id']}.png").convert('RGB').resize((w, h), Image.Resampling.NEAREST)
        a = np.asarray(raw).astype(np.float32)
        x0, y0 = c * C - PAD, r * C - PAD                                                   # local rect origin
        L = np.pad(a, ((max(0, oy - y0), max(0, y0 + C + 2 * PAD - oy - h)), (max(0, ox - x0), max(0, x0 + C + 2 * PAD - ox - w)), (0, 0)), mode='edge')
        L = L[max(0, y0 - oy):, max(0, x0 - ox):][:C + 2 * PAD, :C + 2 * PAD]
        tiles[r, c] = L

def px(r, c, y, x):                     # colour of section (r, c) at grid pixel(s) y, x
    return tiles[r, c][y - (r * C - PAD), x - (c * C - PAD)]

# ---- 2. Minimum-error cuts ----
def cut(cost):                          # cost: rows x band; returns the column of the cheapest top-to-bottom path per row
    H, Wd = cost.shape; acc = cost.copy(); back = np.zeros((H, Wd), np.int8)
    for y in range(1, H):
        prev = np.stack([np.r_[np.inf, acc[y - 1, :-1]], acc[y - 1], np.r_[acc[y - 1, 1:], np.inf]])
        j = prev.argmin(0); back[y] = j - 1; acc[y] += prev[j, np.arange(Wd)]
    path = np.empty(H, int); path[-1] = acc[-1].argmin()
    for y in range(H - 1, 0, -1): path[y - 1] = path[y] + back[y, path[y]]
    return path

def errmap(a, b):
    d = np.abs(a - b).sum(-1)
    return d + .5 * (np.roll(d, 1, 0) + np.roll(d, -1, 0) + np.roll(d, 1, 1) + np.roll(d, -1, 1))

colpick = np.tile(np.arange(A) // C, (A, 1))          # which section column owns each pixel
rowpick = colpick.T.copy()
ys = np.arange(A)
for r in range(N):                                     # vertical joins
    yy = ys[r * C:(r + 1) * C]
    for c in range(N - 1):
        xb = (c + 1) * C; xx = np.arange(xb - BAND, xb + BAND)
        e = errmap(px(r, c, yy[:, None], xx[None]), px(r, c + 1, yy[:, None], xx[None]))
        p = cut(e)
        for i, y in enumerate(yy): colpick[y, xb - BAND:xb + BAND] = np.where(np.arange(2 * BAND) < p[i], c, c + 1)
for c in range(N):                                     # horizontal joins
    xx = ys[c * C:(c + 1) * C]
    for r in range(N - 1):
        yb = (r + 1) * C; yy = np.arange(yb - BAND, yb + BAND)
        e = errmap(px(r, c, yy[:, None], xx[None]), px(r + 1, c, yy[:, None], xx[None])).T
        p = cut(e)
        for i, x in enumerate(xx): rowpick[yb - BAND:yb + BAND, x] = np.where(np.arange(2 * BAND) < p[i], r, r + 1)
owner = rowpick * N + colpick

# ---- 3. Multi-band blend: sum over sections of G(mask) * Laplacian(section) ----
K = np.array([1, 4, 6, 4, 1], np.float32) / 16
def blur(a):
    a = np.pad(a, [(2, 2), (2, 2)] + [(0, 0)] * (a.ndim - 2), mode='edge')
    a = sum(K[i] * a[i:i + a.shape[0] - 4] for i in range(5))
    return sum(K[i] * a[:, i:i + a.shape[1] - 4] for i in range(5))
down = lambda a: blur(a)[::2, ::2]
up = lambda a: blur(np.repeat(np.repeat(a, 2, 0), 2, 1))
acc = [np.zeros((A >> l, A >> l, 3), np.float32) for l in range(LEVELS)]
wacc = [np.zeros((A >> l, A >> l), np.float32) for l in range(LEVELS)]
for (r, c), img in tiles.items():
    x0, y0 = c * C - PAD, r * C - PAD; S = C + 2 * PAD
    m = np.zeros((S, S), np.float32)
    gy0, gx0 = max(0, y0), max(0, x0); gy1, gx1 = min(A, y0 + S), min(A, x0 + S)
    m[gy0 - y0:gy1 - y0, gx0 - x0:gx1 - x0] = owner[gy0:gy1, gx0:gx1] == r * N + c
    g = [img]; gm = [m]
    for l in range(1, LEVELS): g.append(down(g[-1])); gm.append(down(gm[-1]))
    for l in range(LEVELS):
        lap = g[l] - up(g[l + 1]) if l < LEVELS - 1 else g[l]
        s = 1 << l; ly0, lx0 = y0 // s, x0 // s; n = S // s
        a0y, a0x = max(0, ly0), max(0, lx0); a1y, a1x = min(A // s, ly0 + n), min(A // s, lx0 + n)
        sl = (slice(a0y - ly0, a1y - ly0), slice(a0x - lx0, a1x - lx0))
        acc[l][a0y:a1y, a0x:a1x] += gm[l][sl][..., None] * lap[sl]
        wacc[l][a0y:a1y, a0x:a1x] += gm[l][sl]
img = acc[-1] / np.maximum(wacc[-1], 1e-6)[..., None]
for l in range(LEVELS - 2, -1, -1): img = up(img) + acc[l] / np.maximum(wacc[l], 1e-6)[..., None]

# ---- 4. Back to the pack's palette, then 2 x 2 blocks ----
pal = np.unique(np.concatenate([np.asarray(Image.open(P / 'runtime-1024' / f'R{r}C{c}.png').convert('RGB'))[::2, ::2].reshape(-1, 3)
                                for r in range(1, 9) for c in range(1, 9)]), axis=0)
palimg = Image.new('P', (1, 1)); palimg.putpalette(pal.astype(np.uint8).ravel().tolist() + [0] * (768 - 3 * len(pal)))
art = Image.fromarray(np.clip(img + .5, 0, 255).astype(np.uint8)).quantize(palette=palimg, dither=Image.Dither.NONE).convert('RGB')
(OUT / 'assets/map').mkdir(parents=True, exist_ok=True)
for r in range(N):
    for c in range(N):
        art.crop((c * C, r * C, (c + 1) * C, (r + 1) * C)).resize((1024, 1024), Image.Resampling.NEAREST).save(OUT / 'assets/map' / f'R{r + 1}C{c + 1}.png', optimize=True)
if DEBUG:
    art.save(OUT / 'tools/terrain/stitched-4096.png')
    hue = (owner * 37 % 64).astype(np.uint8) * 4
    Image.fromarray(hue).save(OUT / 'tools/terrain/stitch-cuts.png')
print('palette', len(pal), 'sections', len(tiles))
