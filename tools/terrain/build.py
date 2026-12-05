"""Build the game's map data from the Eternal-Realms-8192-World package.

Usage: python3 tools/terrain/build.py <Eternal-Realms-8192-World folder> [--debug]

Reads the package's reference/source-map.png (the 1254 px source art), data/gameplay/surfaces.bin
(traced L0/L1/L2 floors and ramps, source pixels) and data/gameplay/map.json.
The traced surfaces are corrected against the artwork, never the other way round:
  - painted water, lava and cliff faces become blocked (255),
  - painted floor the tracing left blocked gets the level of the nearest traced floor,
  - two biomes never touch: where they would, the pixels become blocked,
  - the four bridges and the eight ramps stay as traced; the plaza is its paving, walled except at the bridges.
Writes the 64 sections assets/map/R1C1..R8C8.png (copied unchanged from tiles-1024/), assets/map/liquid.png, world/surfaces.js and world/terrain.js.
Run it from the repo root. Needs numpy and Pillow.
"""
import sys, json, shutil
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

H = Path(sys.argv[1]).expanduser()
OUT = Path(__file__).resolve().parents[2]
W = 1254
meta = json.loads((H / 'data/gameplay/map.json').read_text())
art = Image.open(H / 'reference/source-map.png').convert('RGB')
im = np.asarray(art).astype(np.float32)
z0 = np.frombuffer((H / 'data/gameplay/surfaces.bin').read_bytes(), np.uint8).reshape(W, W)
corr = json.loads((Path(__file__).parent / 'corrections.json').read_text())

def poly(points, grow=0):
    a = Image.new('L', (W, W)); d = ImageDraw.Draw(a); d.polygon([tuple(p) for p in points], fill=1)
    m = np.asarray(a).astype(bool)
    return dilate(m, grow) if grow else m

def dilate(m, r):
    o = m.copy()
    for k in range(1, r + 1):
        o[k:, :] |= m[:-k, :]; o[:-k, :] |= m[k:, :]
    p = o.copy()
    for k in range(1, r + 1):
        p[:, k:] |= o[:, :-k]; p[:, :-k] |= o[:, k:]
    return p

def erode(m, r): return ~dilate(~m, r)

def components(m):
    """4-connected labels of a boolean mask. Returns (labels, sizes)."""
    lab = np.zeros(W * W, np.int32); flat = m.ravel(); sizes = [0]; n = 0
    for s in np.flatnonzero(flat):
        if lab[s]: continue
        n += 1; lab[s] = n; q = [s]; c = 0
        while q:
            i = q.pop(); c += 1; x = i % W
            for j in (i - 1 if x else -1, i + 1 if x < W - 1 else -1, i - W, i + W):
                if 0 <= j < W * W and flat[j] and not lab[j]: lab[j] = n; q.append(j)
        sizes.append(c)
    return lab.reshape(W, W), np.array(sizes)

def drop_small(m, n):
    lab, sizes = components(m)
    return m & (sizes[lab] >= n)

# ---- 1. Classify the artwork: water, lava, cliff faces (k-means palette, labelled by hand) ----
rng = np.random.default_rng(1); X = im.reshape(-1, 3)
S = X[rng.choice(len(X), 200000, replace=False)]; C = S[rng.choice(len(S), 18, replace=False)]
for _ in range(25):
    a = ((S[:, None] - C[None]) ** 2).sum(-1).argmin(1)
    C = np.array([S[a == k].mean(0) if (a == k).any() else C[k] for k in range(len(C))])
lab = np.concatenate([((X[i:i + 250000, None] - C[None]) ** 2).sum(-1).argmin(1) for i in range(0, len(X), 250000)]).reshape(W, W)
def near(rgb): return int(((C - np.array(rgb)) ** 2).sum(1).argmin())
WATER = [near((109, 209, 211)), near((65, 155, 175))]
LAVA = [near((248, 119, 80)), near((196, 75, 87))]
CLIFF = [near((137, 82, 134)), near((112, 70, 119))]
water = drop_small(erode(dilate(np.isin(lab, WATER), 2), 2), 400)
R, G, B = im[..., 0], im[..., 1], im[..., 2]
lava_raw = np.isin(lab, LAVA) | ((R - B > 80) & (R - G > 70) & (R > 180) & (G < 150))
lava_raw = erode(dilate(lava_raw, 2), 2)
lava = dilate(erode(lava_raw, 4), 5) & dilate(lava_raw, 1)   # drops the thin glowing cracks on the volcano summit
lava = drop_small(lava, 400)
for f in corr['falls']:                                     # foam and spray at the foot of each fall
    x0, y0, x1, y1 = f['box']
    (water if f['kind'] == 'water' else lava)[y0:y1, x0:x1] = True
cliff = drop_small(np.isin(lab, CLIFF), 40)

# ---- 2. Fixed areas that stay exactly as traced ----
# The plaza floor is the paving inside its stone wall; the wall blocks except at the four bridges.
hub_floor = poly(corr['hub_floor']); bridges = np.zeros((W, W), bool)
for b in meta['bridges']: bridges |= poly(b['polygon'])
hub = hub_floor | bridges
hub_wall = dilate(hub_floor, corr['hub_wall']) & ~hub
hub_zone = hub | hub_wall
ramp = (z0 >= 10) & (z0 < 255)
ramp_zone = dilate(ramp, 2)
keep = hub_zone | ramp_zone

# ---- 3. Biome of every traced floor pixel ----
BIO = {'grass': 1, 'snow': 2, 'volcano': 3, 'sand': 4}
bio = np.zeros((W, W), np.uint8)
for n, p in meta['regions'].items(): bio[poly(p)] = BIO[n]
bio[hub] = 5

# ---- 4. Corrected surface raster ----
z = z0.copy()
blocked_art = water | lava | (cliff & ~dilate(bridges, 10))   # the dark stone ends of the bridges are not cliffs
for r in corr['block']: blocked_art[r[1]:r[3], r[0]:r[2]] = True
for r in corr['clear']: blocked_art[r[1]:r[3], r[0]:r[2]] = False
z[blocked_art & ~keep] = 255
z[hub] = 0; z[hub_wall] = 255
# Seeds: traced floors that survived. Fill painted floor the tracing left blocked.
fill = (z0 == 255) & ~blocked_art & ~keep
seed = (z != 255) & ~fill
lvl = np.where(seed, z, 255).astype(np.uint8).ravel(); bb = np.where(seed, bio, 0).astype(np.uint8).ravel()
openf = fill.ravel().copy()
q = deque(np.flatnonzero(seed.ravel() & (dilate(fill, 1).ravel())))
while q:
    i = q.popleft(); x = i % W
    for j in (i - 1 if x else -1, i + 1 if x < W - 1 else -1, i - W, i + W):
        if 0 <= j < W * W and openf[j]:
            openf[j] = False; l = lvl[i]
            lvl[j] = l if l < 10 else 255; bb[j] = bb[i]
            if lvl[j] != 255: q.append(j)
z = np.where(fill, lvl.reshape(W, W), z); bio = bb.reshape(W, W)
# Traced terraces reach past the traced biome outlines in places: give those floors the biome of the floor they join.
walkf = (z != 255).ravel(); bf = bio.ravel().copy(); bf[~walkf] = 0
q = deque(np.flatnonzero((bf > 0) & dilate((bf == 0).reshape(W, W) & (z != 255), 1).ravel()))
while q:
    i = q.popleft(); x = i % W
    for j in (i - 1 if x else -1, i + 1 if x < W - 1 else -1, i - W, i + W):
        if 0 <= j < W * W and walkf[j] and bf[j] == 0: bf[j] = bf[i]; q.append(j)
bio = bf.reshape(W, W)
# Biomes never touch outside the hub: block a 2 px seam wherever they would.
walk = (z != 255)
seam = np.zeros((W, W), bool)
for b in (1, 2, 3, 4):
    m = walk & (bio == b)
    seam |= dilate(m, 2) & walk & (bio != b) & (bio != 5) & (bio != 0)
z[seam & ~keep] = 255
# Small floor islands cut off by the corrections are just painted specks.
z[(z != 255) & ~drop_small(z != 255, 30)] = 255
# Floor patches no route reaches but that touch a reachable floor with no cliff between are one painted floor
# split by the tracing: give them the level of the reachable floor they share the longest edge with.
RAMP_OF = {r['surface_id']: r for r in meta['ramps']}
spawn_xy = meta['spawn']['position']
for _ in range(6):
    patch = np.zeros((W, W), np.int32); base = 0
    for v in np.unique(z[z != 255]):
        lab_v, _s = components(z == v); patch[lab_v > 0] = lab_v[lab_v > 0] + base; base += len(_s) - 1
    level_of = np.zeros(base + 1, np.int32)
    level_of[patch.ravel()] = z.ravel()
    pairs = []
    for a, b in ((patch[:, :-1], patch[:, 1:]), (patch[:-1, :], patch[1:, :])):
        m = (a > 0) & (b > 0) & (a != b); pairs.append(np.stack([a[m], b[m]], 1))
    pairs = np.concatenate(pairs); pairs = np.concatenate([pairs, pairs[:, ::-1]])
    keys, counts = np.unique(pairs[:, 0].astype(np.int64) * (base + 1) + pairs[:, 1], return_counts=True)
    nb = {}
    for k, c in zip(keys, counts): nb.setdefault(int(k // (base + 1)), []).append((int(k % (base + 1)), int(c)))
    def joins(a, b):   # can you walk from patch a into patch b?
        la, lb = level_of[a], level_of[b]
        if la == lb: return False
        r = RAMP_OF.get(la) or RAMP_OF.get(lb)
        if not r or (la in RAMP_OF and lb in RAMP_OF): return False
        flat = lb if la in RAMP_OF else la
        return flat in (r['from_level'], r['to_level'])
    start = patch[spawn_xy[1], spawn_xy[0]]; seen = {start}; q = [start]
    while q:
        a = q.pop()
        for b, _c in nb.get(a, []):
            if b not in seen and joins(a, b): seen.add(b); q.append(b)
    changed = 0
    for a in range(1, base + 1):
        if a in seen or level_of[a] >= 10: continue
        best = max((c, b) for b, c in nb.get(a, [(0, 0)]) if b in seen and level_of[b] < 10) if any(b in seen and level_of[b] < 10 for b, _c in nb.get(a, [])) else None
        if best: z[patch == a] = level_of[best[1]]; changed += 1
    print('relabelled patches', changed)
    if not changed: break
for f in corr['level']:                                     # hand fixes for level labels
    x0, y0, x1, y1 = f['box']; m = np.zeros((W, W), bool); m[y0:y1, x0:x1] = True
    z[m & (z == f['from'])] = f['to']

# ---- 5. Outputs ----
(OUT / 'assets/map').mkdir(parents=True, exist_ok=True)
for t in H.glob('tiles-1024/R[1-8]C[1-8].png'): shutil.copy2(t, OUT / 'assets/map' / t.name)
liq = np.zeros((W, W, 3), np.uint8)
liq[..., 2] = np.where(water & ~hub, 255, 0); liq[..., 0] = np.where(lava & ~hub, 255, 0)
Image.fromarray(liq).save(OUT / 'assets/map/liquid.png', optimize=True)

CODE = {0: 'a', 1: 'b', 2: 'c', 255: 'x'}
for r in meta['ramps']: CODE[r['surface_id']] = chr(ord('k') + r['surface_id'] - 10)
flat = z.ravel(); starts = np.r_[0, np.flatnonzero(flat[1:] != flat[:-1]) + 1]; ends = np.r_[starts[1:], len(flat)]
rle = ''.join((str(e - s) if e - s > 1 else '') + CODE[int(flat[s])] for s, e in zip(starts, ends))
nav = {'w': W, 'scale': meta['world_units_per_source_pixel'],
       'ramps': [{k: r[k] for k in ('id', 'surface_id', 'from_level', 'to_level', 'lower', 'upper', 'endpoint_tolerance')} for r in meta['ramps']],
       'spawn': meta['spawn']['position'], 'bosses': meta['boss_areas'], 'bridges': meta['bridges'], 'hub': corr['hub_floor']}
(OUT / 'world/surfaces.js').write_text(
    '/* Generated by tools/terrain/build.py from the map handoff. Do not edit by hand.\n'
    '   SURF_RLE: 1254 x 1254 source pixels, row-major, run-length: a count then a code.\n'
    '   Codes: a L0 floor, b L1 terrace, c L2 summit, k-r ramps (surface ids 10-17), x blocked. One source pixel = NAV.scale world px. */\n'
    'const NAV = ' + json.dumps(nav, separators=(',', ':')) + ';\n'
    'const SURF_RLE = "' + rle + '";\n')

# Tile grid (256 x 256) for spawns, chests, projectiles and region names.
N = 256; e = np.round(np.arange(N + 1) * W / N).astype(int)
def tiles(m):
    m = m.astype(np.float32)
    return np.add.reduceat(np.add.reduceat(m, e[:-1], 0), e[:-1], 1) / np.outer(np.diff(e), np.diff(e))
fw, fl, fwalk, framp, fhub = tiles(water), tiles(lava), tiles(z != 255), tiles(ramp), tiles(hub & (z != 255))
g = np.full((N, N), '#')
g[fwalk > .5] = '.'; g[(fhub > .5)] = '='; g[framp > .2] = '^'
g[(fw > .5) & (fwalk < .5)] = '~'; g[(fl > .5) & (fwalk < .5)] = 'L'
RB = {1: 'g', 2: 's', 3: 'v', 4: 'd', 5: 'h'}
# A tile's region is the biome of its walkable pixels; tiles with none fall back to the traced region polygons.
breg = np.zeros((W, W), np.uint8)
for n, p in meta['regions'].items(): breg[poly(p)] = BIO[n]
breg[dilate(hub, 8)] = 5
wb = np.where(z != 255, np.where(hub_zone, 5, bio), 0)
tb = np.stack([tiles(wb == k) * 100 + tiles(dilate(wb == k, 5)) * 10 + tiles(breg == k) for k in range(1, 6)]).argmax(0) + 1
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
    '/* Generated by tools/terrain/build.py from the map handoff. Run-length rows: a count then a code.\n'
    '   Codes: . ground  # cliff or edge  ~ water  L lava  = plaza or bridge  ^ ramp.  Regions: h hub, g grass, s snow, v volcano, d desert.\n'
    '   Collision uses world/surfaces.js; this grid only places spawns and chests, stops projectiles and names regions. */\n'
    'const TERR=' + json.dumps(terr, separators=(',', ':')) + ';\n')

# --debug: review overlay (green L0, blue L1, purple L2, yellow ramps, red blocked) and raw arrays. Not committed.
if '--debug' in sys.argv:
    ov = np.zeros((W, W, 4), np.uint8)
    for v, c in {0: (80, 220, 150, 80), 1: (80, 150, 255, 110), 2: (170, 90, 245, 110), 255: (240, 40, 80, 110)}.items(): ov[z == v] = c
    ov[ramp] = (255, 221, 60, 170)
    Image.alpha_composite(art.convert('RGBA'), Image.fromarray(ov)).save(OUT / 'tools/terrain/overlay.png')
    np.save(Path(__file__).parent / '.surfaces.npy', z); np.save(Path(__file__).parent / '.bio.npy', bio)
print('runs', len(starts), 'rle bytes', len(rle), 'walkable', int((z != 255).sum()), 'fill', int(fill.sum()), 'seam', int(seam.sum()))
