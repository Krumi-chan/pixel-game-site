"""Build the map's collision, heights and liquids from the finished artwork.

Usage: python3 tools/terrain/collide.py <Eternal-Realms-8192-World folder> [--debug]

Reads the 64 map sections assets/map/R1C1..R8C8.png (4096 art px; run stitch.py first), the package's
data/gameplay/map.json (ramps, spawn, bridges, biome polygons, boss clearings: 1254 px source coordinates) and
tools/terrain/prior.png: the previous collision at 1254 px (0/1/2 floors, 10-17 ramps, 250 water, 251 lava, 255 wall).
The prior only supplies labels: what a wall, a floor level and a ramp looked like. Shapes come from the art:
  1. every art pixel is classed floor, wall (cliff face, stone rail), water or lava by a lookup on its palette
     colour and local stripe texture, trained on prior pixels far from any prior edge;
  2. the stone rails beside each ramp become walls;
  3. ramps are the prior ramps grown to fill the corridor between their rails;
  4. each floor area between walls takes the prior level most of it had; the plaza and its bridges stay as traced.
Writes world/surfaces.js (2048 x 2048 grid, 4 world px per cell), world/terrain.js and assets/map/liquid.png (2048 px).
With --debug also writes tools/terrain/overlay.png. Run it from the repo root. Needs numpy and Pillow.
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

PKG = Path(sys.argv[1]).expanduser()
OUT = Path(__file__).resolve().parents[2]
A, G, SRC = 4096, 2048, 1254           # art px, collision grid, source px per side
meta = json.loads((PKG / 'data/gameplay/map.json').read_text())
corr = json.loads((Path(__file__).parent / 'corrections.json').read_text())
art = np.zeros((A, A, 3), np.uint8)
for r in range(8):
    for c in range(8):
        art[r * 512:(r + 1) * 512, c * 512:(c + 1) * 512] = np.asarray(Image.open(OUT / 'assets/map' / f'R{r + 1}C{c + 1}.png').convert('RGB'))[::2, ::2]
prior = np.asarray(Image.open(Path(__file__).parent / 'prior.png'))

def at(res, a):                         # resample a 1254 source raster to res x res, nearest
    i = np.arange(res) * SRC // res; return a[i][:, i]
def poly(points, res, grow=0):          # polygon in source coordinates, rasterised at res
    k = res / SRC; im = Image.new('L', (res, res)); ImageDraw.Draw(im).polygon([(x * k, y * k) for x, y in points], fill=1)
    m = np.asarray(im).astype(bool); return dilate(m, grow) if grow else m
def dilate(m, r):
    o = m.copy()
    for k in range(1, r + 1): o[k:] |= m[:-k]; o[:-k] |= m[k:]
    p = o.copy()
    for k in range(1, r + 1): p[:, k:] |= o[:, :-k]; p[:, :-k] |= o[:, k:]
    return p
def erode(m, r): return ~dilate(~m, r)
def box(m, r):
    m = np.pad(m.astype(np.float32), r + 1, mode='edge'); c = m.cumsum(0); c = c[2 * r + 1:] - c[:-2 * r - 1]
    c = c.cumsum(1); c = c[:, 2 * r + 1:] - c[:, :-2 * r - 1]; return c[:-1, :-1] / (2 * r + 1) ** 2
def components(m):                      # 4-connected labels (0 = background) by min-label propagation
    n = m.size; L = np.where(m.ravel(), np.arange(1, n + 1), 0).reshape(m.shape)
    while True:
        o = L.copy(); big = n + 1; M = np.where(m, L, big)
        for s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            M = np.minimum(M, np.where(m, np.roll(np.where(m, M, big), s, (0, 1)), big))
        L = np.where(m, M, 0); f = L.ravel(); f2 = np.concatenate([[0], f])
        for _ in range(4): f = np.where(f > 0, f2[f], 0)
        L = f.reshape(m.shape)
        if (L == o).all(): return L
# ---- 1. Class of every art pixel: 0 floor, 1 wall, 2 water, 3 lava ----
P = at(A, prior)
old = np.where(P == 255, 1, 0); old[P == 250] = 2; old[P == 251] = 3
conf = np.zeros((A, A), bool)
for k in range(4): conf |= erode(old == k, 12) & (old == k)
key = (art[..., 0].astype(np.int32) << 16) | (art[..., 1].astype(np.int32) << 8) | art[..., 2]
_, pal = np.unique(key, return_inverse=True); pal = pal.reshape(A, A); NP = pal.max() + 1
lum = art.astype(np.float32) @ np.array([.3, .59, .11], np.float32)
GX = box(np.abs(np.diff(lum, axis=1, append=lum[:, -1:])), 4); GY = box(np.abs(np.diff(lum, axis=0, append=lum[-1:])), 4)
ratio = np.digitize(GX / (GY + 1), [.8, 1.5, 3]); strength = np.digitize(GX + GY, [4, 12])
f = (pal * 4 + ratio) * 3 + strength
cnt = np.zeros((NP * 12, 4)); np.add.at(cnt, (f[conf], old[conf]), 1)
pc = np.zeros((NP, 4)); np.add.at(pc, (pal[conf], old[conf]), 1)
lab = (cnt + 2 * (pc / np.maximum(pc.sum(1, keepdims=True), 1)).repeat(12, 0)).argmax(1)[f]
lab[(lab == 1) & (ratio == 0) & (strength == 0)] = 0          # smooth shading at a cliff's foot is floor, not wall
lab = np.stack([box(lab == k, 2) for k in range(4)]).argmax(0)

# ---- 2. Stone rails beside the ramps: bright, outlined blocks that stand out from the smooth ground ----
ramp_src = (prior >= 10) & (prior <= 17)
near = dilate(at(A, ramp_src), 70)
rail = (np.abs(lum - box(lum, 4)) > 22) & near
rail = erode(dilate(rail, 4), 3) & near
lab[rail] = 1

# ---- 3. Down to the 2048 collision grid (a cell is wall or liquid if most of its 2 x 2 art px are) ----
q = np.stack([lab[0::2, 0::2], lab[1::2, 0::2], lab[0::2, 1::2], lab[1::2, 1::2]])
cls = np.stack([(q == k).sum(0) for k in range(4)]).argmax(0)
cls[(q == 1).sum(0) >= 2] = 1
Pg = at(G, prior)
hub_floor = poly(corr['hub_floor'], G); bridges = np.zeros((G, G), bool)
for b in meta['bridges']: bridges |= poly(b['polygon'], G)
hub = hub_floor | bridges
hub_wall = dilate(hub_floor, round(corr['hub_wall'] * G / SRC)) & ~dilate(bridges, 3) & ~hub
cls[hub] = 0; cls[hub_wall] = 1
edge = np.zeros((G, G), bool); edge[:2] = edge[-2:] = edge[:, :2] = edge[:, -2:] = True; cls[edge] = 1
floor = cls == 0

# ---- 4. Ramps: the corridor between each ramp's two rails ----
# A cell is in the corridor if a rail lies within reach on both sides of it, across the ramp's direction.
# Rim lines drawn across a corridor's open ends are carved away, so the ramp opens onto the ground above and below.
def between(rl, d, reach, along=0):
    u = d / np.hypot(*d); v = np.array([-u[1], u[0]]); hit = [np.zeros(rl.shape, bool), np.zeros(rl.shape, bool)]
    if along:
        for t in range(-along, along + 1): rl = rl | np.roll(rl, (round(u[1] * t), round(u[0] * t)), (0, 1))
    for k in range(1, reach):
        for i, sg in enumerate((1, -1)): hit[i] |= np.roll(rl, (round(-sg * v[1] * k), round(-sg * v[0] * k)), (0, 1))
    return hit[0] & hit[1] & ~rl
rampg = np.zeros((G, G), np.uint8); RW = 140
for r in meta['ramps']:
    s_ = r['surface_id']; ys, xs = np.nonzero(Pg == s_); cy, cx = int(ys.mean()), int(xs.mean())
    y0, x0 = max(0, cy - RW), max(0, cx - RW); sl = (slice(y0, cy + RW), slice(x0, cx + RW))
    rl = rail[0::2, 0::2][sl] | rail[1::2, 1::2][sl]
    d = (np.array(r['upper']) - np.array(r['lower'])) * G / SRC
    cor = between(rl, d, 100) & ~((cls[sl] == 2) | (cls[sl] == 3))
    keepc = components(cor); idc, nc = np.unique(keepc[keepc > 0], return_counts=True)
    cor = keepc == idc[nc.argmax()]                          # the one corridor, not stray gaps between other lines
    ends = between(rl, d, 100, along=10) & ~cor & ~((cls[sl] == 2) | (cls[sl] == 3))
    ends &= dilate(cor, 12)
    cls[sl][ends & (cls[sl] == 1)] = 0; cls[sl][cor] = 0
    rampg[sl][cor & (rampg[sl] == 0)] = s_
# A bridge's dark end outline is not a wall.
cls[dilate(bridges, 10) & (cls == 1) & ~hub_wall] = 0
floor = cls == 0

# ---- 5. Levels ----
# Prior level of every cell: floor cells the prior had as wall take the nearest prior floor level.
def fill(zl, mask):
    zl = zl.copy()
    for _ in range(400):
        u = mask & (zl > 2)
        if not u.any(): break
        for s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = np.roll(zl, s, (0, 1)); t = u & (n <= 2); zl[t] = n[t]; u &= ~t
    return zl
pl = fill(np.where(Pg <= 2, Pg, 255).astype(np.uint8), floor)
# North edges of raised ground have no cliff face, only a rim line. Near every prior level boundary the art's
# rim line (pixels that stand out from the ground around them) becomes wall.
pb = np.zeros((G, G), bool)
for s in ((1, 0), (0, 1)):
    n = np.roll(pl, s, (0, 1)); pb |= (pl <= 2) & (n <= 2) & (n != pl)
band = dilate(pb, 12) & floor & ~dilate(rampg > 0, 3) & ~hub
lumg = lum[::2, ::2]; line = np.abs(lumg - box(lumg, 4)) > 14
line = erode(dilate(line & band, 2), 1) & band
cls[line] = 1; floor = cls == 0
area = floor & (rampg == 0)
L = components(area)
ids, inv = np.unique(L, return_inverse=True); inv = inv.reshape(G, G)
votes = np.zeros((len(ids), 3))
for v in range(3): votes[:, v] = np.bincount(inv[(pl == v) & area], minlength=len(ids))
size = np.bincount(inv.ravel(), minlength=len(ids))
lvl = np.where(votes.sum(1) > 0, votes.argmax(1), 255).astype(np.uint8)
mix = (votes.max(1) < .97 * votes.sum(1)) & (size > 200); mix[0] = False
mixed = [(int(size[i]), votes[i].astype(int).tolist()) for i in np.flatnonzero(mix)]
zl = lvl[inv]; zl[~area] = 255
# An area the art leaves open between levels is split by a watershed: each level grows from the cells well
# inside it, and the levels meet on the art's strongest lines (the rim of the raised ground).
mm = mix[inv] & area
pbm = np.zeros((G, G), bool)
for s in ((1, 0), (0, 1), (-1, 0), (0, -1)): pbm |= (pl <= 2) & (np.roll(pl, s, (0, 1)) <= 2) & (np.roll(pl, s, (0, 1)) != pl)
open_ = mm & dilate(pbm, 14)
zl[mm] = pl[mm]; zl[open_] = 254
ln = np.abs(lum - box(lum, 4)); elev = np.maximum.reduce([ln[0::2, 0::2], ln[1::2, 0::2], ln[0::2, 1::2], ln[1::2, 1::2]])
import heapq
h = []; ys, xs = np.nonzero(open_)
for y, x in zip(ys, xs):
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        v = zl[y + dy, x + dx]
        if v <= 2: heapq.heappush(h, (elev[y, x], y, x, int(v))); break
while h:
    e_, y, x, v = heapq.heappop(h)
    if zl[y, x] != 254: continue
    zl[y, x] = v
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if zl[y + dy, x + dx] == 254: heapq.heappush(h, (elev[y + dy, x + dx], y + dy, x + dx, v))
zl[zl == 254] = 255
z = np.where(rampg > 0, rampg, zl).astype(np.uint8)
small = (size < 40)[inv] & area; z[small] = 255                # specks too small to stand on

# Ramp ends: the middle of where each corridor meets its lower and its upper level.
def ramp_ends(z, say=False):
    out = []
    for r in meta['ramps']:
        m = rampg == r['surface_id']; pts = {}
        for key_, lv in (('lower', r['from_level']), ('upper', r['to_level'])):
            t = m & dilate(z == lv, 2); ys, xs = np.nonzero(t)
            pts[key_] = [round(float(xs.mean()) * SRC / G, 1), round(float(ys.mean()) * SRC / G, 1)] if len(xs) else r[key_]
        out.append({**{k: r[k] for k in ('id', 'surface_id', 'from_level', 'to_level', 'endpoint_tolerance')}, **pts})
        if say: print(r['id'], 'cells', int(m.sum()), 'lower', r['lower'], '->', pts['lower'], 'upper', r['upper'], '->', pts['upper'])
    return out
ramps = ramp_ends(z)

# ---- 5b. Reachability repair: floor the walls cut off from the spawn gets a gap carved to the nearest
# reachable floor of the same level (through rail or rim walls only, never liquid or the plaza wall) ----
from collections import deque
def reach(z):
    RAMP = {r['surface_id']: r for r in ramps}
    k = G / SRC; seen = np.zeros((G, G), bool); sx, sy = (int(v * k) for v in meta['spawn']['position'])
    seen[sy, sx] = True; q = deque([(sy, sx)])
    ends = {}
    for sid, r in RAMP.items():
        lo, up = np.array(r['lower']) * k, np.array(r['upper']) * k; ends[sid] = (lo, up - lo, r)
    def t(sid, x, y):
        lo, d, _ = ends[sid]; return min(1, max(0, ((x - lo[0]) * d[0] + (y - lo[1]) * d[1]) / (d @ d)))
    while q:
        y, x = q.popleft(); a = z[y, x]
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if seen[ny, nx]: continue
            b = z[ny, nx]
            if b == 255: continue
            ok = a == b
            if not ok and (a >= 10) != (b >= 10):
                sid, fl = (a, b) if a >= 10 else (b, a); r = ends[sid][2]; tt = t(sid, x, y) if a >= 10 else t(sid, nx, ny)
                ok = (fl == r['from_level'] and tt <= r['endpoint_tolerance']) or (fl == r['to_level'] and tt >= 1 - r['endpoint_tolerance'])
            if ok: seen[ny, nx] = True; q.append((ny, nx))
    return seen
carved = []
def carve(comp, v, seen):
    passable = (cls == 1) & ~hub_wall & ~hub & (z == 255)
    par = {}; q = deque()
    for y, x in np.argwhere(comp & dilate(passable, 1)): par[(y, x)] = None; q.append((y, x, 0))
    while q:
        y, x, dd = q.popleft()
        if dd > 40: continue
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if (ny, nx) in par or not (0 < ny < G - 1 and 0 < nx < G - 1): continue
            par[(ny, nx)] = (y, x)
            if seen[ny, nx] and z[ny, nx] == v:
                path = np.zeros((G, G), bool); c_ = (ny, nx)
                while c_ is not None: path[c_] = True; c_ = par[c_]
                cut = dilate(path, 4) & passable; z[cut] = v; cls[cut] = 0
                ys, xs = np.nonzero(path); carved.append((int(xs.mean() * SRC / G), int(ys.mean() * SRC / G), int(path.sum())))
                return True
            if passable[ny, nx]: q.append((ny, nx, dd + 1))
    return False
for _ in range(12):
    seen = reach(z); comps = []
    for v in range(3):
        LU = components((z == v) & ~seen); idu, nu = np.unique(LU[LU > 0], return_counts=True)
        comps += [(n, LU == i, v) for i, n in zip(idu, nu) if n > 3000]
    if not any(carve(c, v, seen) for n, c, v in sorted(comps, key=lambda t: -t[0])): break
seen = reach(z)
print('still cut off after repair (cells):', int(((z <= 2) & ~seen).sum()))
print('carved gaps (source x, y, cells):', carved)
ramps = ramp_ends(z, True)

# ---- 6. Outputs ----
water = cls == 2; lava = cls == 3
liq = np.zeros((G, G, 3), np.uint8); liq[..., 2] = np.where(water & ~hub, 255, 0); liq[..., 0] = np.where(lava & ~hub, 255, 0)
Image.fromarray(liq).save(OUT / 'assets/map/liquid.png', optimize=True)
CODE = {0: 'a', 1: 'b', 2: 'c', 255: 'x'}
for r in meta['ramps']: CODE[r['surface_id']] = chr(ord('k') + r['surface_id'] - 10)
flat = z.ravel(); starts = np.r_[0, np.flatnonzero(flat[1:] != flat[:-1]) + 1]; ends = np.r_[starts[1:], len(flat)]
rle = ''.join((str(e - s) if e - s > 1 else '') + CODE[int(flat[s])] for s, e in zip(starts, ends))
nav = {'w': SRC, 'g': G, 'scale': meta['world_units_per_source_pixel'],
       'ramps': ramps,
       'spawn': meta['spawn']['position'], 'bosses': meta['boss_areas'], 'bridges': meta['bridges'], 'hub': corr['hub_floor']}
(OUT / 'world/surfaces.js').write_text(
    '/* Generated by tools/terrain/collide.py from the map art. Do not edit by hand.\n'
    '   SURF_RLE: NAV.g x NAV.g cells (8192 / NAV.g world px each), row-major, run-length: a count then a code.\n'
    '   Codes: a L0 floor, b L1 terrace, c L2 summit, k-r ramps (surface ids 10-17), x blocked.\n'
    '   Ramps, spawn, bridges, hub and boss clearings are in 1254 px source coordinates (x NAV.scale for world px). */\n'
    'const NAV = ' + json.dumps(nav, separators=(',', ':')) + ';\n'
    'const SURF_RLE = "' + rle + '";\n')

N = 256; e = np.arange(N + 1) * G // N
def tiles(m): return np.add.reduceat(np.add.reduceat(m.astype(np.float32), e[:-1], 0), e[:-1], 1) / (G // N) ** 2
ramp = rampg > 0
fw, fl, fwalk, framp, fhub = tiles(water), tiles(lava), tiles(z != 255), tiles(ramp), tiles(hub & (z != 255))
g = np.full((N, N), '#')
g[fwalk > .5] = '.'; g[fhub > .5] = '='; g[framp > .2] = '^'
g[(fw > .5) & (fwalk < .5)] = '~'; g[(fl > .5) & (fwalk < .5)] = 'L'
BIO = {'grass': 1, 'snow': 2, 'volcano': 3, 'sand': 4}; RB = {1: 'g', 2: 's', 3: 'v', 4: 'd', 5: 'h'}
breg = np.zeros((G, G), np.uint8)
for n, p in meta['regions'].items(): breg[poly(p, G)] = BIO[n]
for _ in range(300):                                            # cells outside every biome polygon take the nearest biome
    u = breg == 0
    if not u.any(): break
    for s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = np.roll(breg, s, (0, 1)); t = u & (n > 0); breg[t] = n[t]; u &= ~t
breg[dilate(hub, 13)] = 5
# A connected floor area belongs to the biome most of it lies in (the biome polygons are only rough outlines).
LB = components((z != 255) & ~hub); idb, invb = np.unique(LB, return_inverse=True); invb = invb.reshape(G, G)
bv = np.stack([np.bincount(invb.ravel(), weights=(breg == k).ravel(), minlength=len(idb)) for k in range(1, 5)])
cb = bv.argmax(0) + 1; mixb = [(int(bv[:, i].sum()), bv[:, i].astype(int).tolist()) for i in range(1, len(idb)) if bv[:, i].max() < .95 * bv[:, i].sum() and bv[:, i].sum() > 500]
print('areas spanning two biomes:', mixb[:6])
bfl = np.where(LB > 0, cb[invb], breg)
wb = np.where(z != 255, np.where(hub | hub_wall, 5, bfl), 0)
tb = np.stack([tiles(wb == k) * 100 + tiles(dilate(wb == k, 8)) * 10 + tiles(breg == k) for k in range(1, 6)]).argmax(0) + 1
reg = np.vectorize(RB.get)(tb)
def enc(row):
    o = ''; i = 0
    while i < len(row):
        j = i
        while j < len(row) and row[j] == row[i]: j += 1
        o += (str(j - i) if j - i > 1 else '') + row[i]; i = j
    return o
terr = {'w': N, 'h': N, 'ts': 32, 'rows': [enc(r) for r in g], 'reg': [enc(r) for r in reg]}
(OUT / 'world/terrain.js').write_text(
    '/* Generated by tools/terrain/collide.py from the map art. Run-length rows: a count then a code.\n'
    '   Codes: . ground  # cliff or edge  ~ water  L lava  = plaza or bridge  ^ ramp.  Regions: h hub, g grass, s snow, v volcano, d desert.\n'
    '   Collision uses world/surfaces.js; this grid only places spawns and chests, stops projectiles and names regions. */\n'
    'const TERR=' + json.dumps(terr, separators=(',', ':')) + ';\n')

if '--debug' in sys.argv:          # green L0, blue L1, purple L2, yellow ramps, red blocked. Not committed.
    ov = np.zeros((G, G, 4), np.uint8)
    for v, c in {0: (60, 230, 120, 90), 1: (60, 140, 255, 120), 2: (190, 60, 255, 120), 255: (255, 0, 40, 150)}.items(): ov[z == v] = c
    ov[ramp] = (255, 221, 60, 170)
    base = Image.fromarray(art[::2, ::2]).convert('RGBA')
    Image.alpha_composite(base, Image.fromarray(ov)).save(OUT / 'tools/terrain/overlay.png')
np.save(Path(__file__).parent / '.z.npy', z)
print('rle bytes', len(rle), 'walkable', int((z != 255).sum()), 'rail px', int(rail.sum()), 'watershed areas', len(mixed))
