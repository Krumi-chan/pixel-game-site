#!/usr/bin/env python3
"""Clean the eight generated boss sheets and pack one atlas per boss.

Usage: python3 tools/bosses/build.py [source-dir] [--review out-dir]

Reads tools/bosses/sheets.json (which PNG is which boss and sheet), never changes the
originals, and writes assets/sprites/bosses/<boss>.png + .json and tools/bosses/REPORT.md.
Each sheet is 1536x1024: 6 columns x 4 rows of 256 px cells on a #FF00FF background.

Steps per sheet:
 1. Key out magenta. Pixels near #FF00FF go transparent wherever they are, so enclosed
    holes go too. Edge pixels that are a blend of magenta and the art next to them are
    unmixed: mostly magenta -> transparent, otherwise they take the art colour.
    Colours that do not lie on that blend line (real purple shading) are kept. A last pass
    peels edge pixels that still have a pure magenta hue.
 2. Split the sheet into blobs. Each blob belongs to the cell holding most of it, so art
    that spills over a cell line is kept whole and never leaks into the neighbour.
 3. Per frame: drop 1-3 px specks away from the art, measure the baseline (lowest solid
    row) and the foot centre.
 4. Align: every body and attack frame sits on one baseline (crouches and collapses keep
    their shape, only the whole frame moves). Loops that should stand still (dormant, idle,
    move, stagger, remains) also get their foot centre steadied. Attack frames keep their
    position in the cell, so lunges survive. Each sheet is shifted as a whole so its
    median foot centre matches the body sheet. Sheet scale differences are measured and
    written as a per-sheet draw scale, never resampled.
 5. Trim, pack into one atlas (256-colour PNG). JSON per frame: [x, y, w, h, ox, oy, fx, fy]:
    atlas rect, top-left offset from the anchor, and the front point (rightmost reach) from the anchor.
"""
import json, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "assets", "sprites", "bosses")
CELL, COLS, ROWS = 256, 6, 4
KEY = np.array([255.0, 0.0, 255.0])

BODY = [  # name, row, first column, frame count (0-based)
    ("dormant", 0, 0, 2), ("awaken", 0, 2, 3), ("roar", 0, 5, 1),
    ("idle", 1, 0, 3), ("move", 1, 3, 3),
    ("stagger", 2, 0, 2), ("phase", 2, 2, 2), ("cast", 2, 4, 2),
    ("death", 3, 0, 4), ("remains", 3, 4, 1),
]
STEADY = {"dormant", "idle", "move", "stagger", "remains"}


def dilate(m, n=1):
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[2:, 2:] | p[:-2, 2:] | p[2:, :-2]
    return m


def box_mean(a, w, r=2):
    """Mean of a over (2r+1)^2 windows, counting only pixels where w is set."""
    k = 2 * r + 1
    ap = np.pad(a * w[..., None], ((r, r), (r, r), (0, 0)))
    wp = np.pad(w.astype(float), r)
    s = np.zeros_like(a); n = np.zeros(w.shape)
    for dy in range(k):
        for dx in range(k):
            s += ap[dy:dy + a.shape[0], dx:dx + a.shape[1]]
            n += wp[dy:dy + a.shape[0], dx:dx + a.shape[1]]
    return s / np.maximum(n, 1)[..., None], n


def key_out(a):
    """Returns (rgb, alpha mask, stats)."""
    dk = np.sqrt(((a - KEY) ** 2).sum(2))
    core = dk < 60
    cand = (dk < 150) & ~core & dilate(core, 2)  # blend pixels only occur next to the key
    solid = ~core & ~cand
    ref, n = box_mean(a, solid, 2)
    v = KEY - ref
    m = np.clip(((a - ref) * v).sum(2) / np.maximum((v * v).sum(2), 1), 0, 1)
    resid = np.sqrt(((a - (ref + m[..., None] * v)) ** 2).sum(2))
    on_line = (n > 0) & (resid < 45)
    gone = core | (cand & on_line & (m > 0.45)) | (cand & (n == 0) & (dk < 110))
    fixed = cand & on_line & ~gone & (m > 0.15)
    rgb = a.copy()
    rgb[fixed] = ref[fixed]
    alpha = ~gone
    # Peel leftover fringe: an edge pixel with a magenta hue (red and blue both high, green far
    # below both) is key spill, not shading. Near the key it goes; otherwise it takes the colour
    # of the art behind it. Three rounds reach fringes two pixels deep. Real purples in these
    # sheets keep green close to red or blue, so they are not touched.
    peeled = 0
    for _ in range(3):
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        hue = alpha & (r > 140) & (b > 140) & (np.minimum(r, b) - g > 90)
        edge = alpha & dilate(~alpha, 1)
        bad = hue & edge
        if not bad.any():
            break
        d2 = np.sqrt(((rgb - KEY) ** 2).sum(2))
        good = alpha & ~hue
        ref2, n2 = box_mean(rgb, good, 2)
        drop = bad & ((d2 < 110) | (n2 == 0))
        alpha = alpha & ~drop
        swap = bad & ~drop
        rgb[swap] = ref2[swap]
        peeled += int(bad.sum())
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    left = int((alpha & (r > 140) & (b > 140) & (np.minimum(r, b) - g > 90)).sum())
    return rgb, alpha, {"keyed": int((~alpha).sum()), "unmixed": int(fixed.sum()), "peeled": peeled, "magenta-left": left}


def label(mask):
    """8-connected components. Returns label image (-1 = empty) and pixel counts."""
    h, w = mask.shape
    lab = np.full(h * w, -1, np.int32)
    flat = mask.ravel()
    sizes = []
    idx = np.flatnonzero(flat)
    for s in idx:
        if lab[s] >= 0:
            continue
        cid = len(sizes); lab[s] = cid; st = [s]; cnt = 0
        while st:
            q = st.pop(); cnt += 1
            y, x = divmod(q, w)
            for dy in (-1, 0, 1):
                yy = y + dy
                if yy < 0 or yy >= h:
                    continue
                for dx in (-1, 0, 1):
                    xx = x + dx
                    if 0 <= xx < w:
                        j = yy * w + xx
                        if flat[j] and lab[j] < 0:
                            lab[j] = cid; st.append(j)
        sizes.append(cnt)
    return lab.reshape(h, w), np.array(sizes)


def split_cells(alpha):
    """Assign every blob to the cell holding most of it. Returns per-cell masks (full-sheet
    size) and notes on spill-over."""
    lab, sizes = label(alpha)
    cells = {}
    notes = []
    ys, xs = np.nonzero(lab >= 0)
    ids = lab[ys, xs]
    cr = np.minimum(ys // CELL, ROWS - 1); cc = np.minimum(xs // CELL, COLS - 1)
    # majority cell per blob
    key = ids * (ROWS * COLS) + cr * COLS + cc
    uk, cnt = np.unique(key, return_counts=True)
    best = {}
    for k, c in zip(uk, cnt):
        b, cell = divmod(int(k), ROWS * COLS)
        if b not in best or c > best[b][1]:
            best[b] = (cell, c)
    owner = np.array([best[b][0] for b in range(len(sizes))])
    own = owner[lab.clip(0)]
    own[lab < 0] = -1
    for cell in range(ROWS * COLS):
        m = own == cell
        cells[cell] = m
        r, c = divmod(cell, COLS)
        inside = m[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL].sum()
        out = int(m.sum() - inside)
        if out > 30:
            notes.append(f"r{r+1}c{c+1}: {out} px spill past the cell line (kept)")
    return cells, notes, lab, owner


def tidy(m):
    """Drop specks of 1-3 px that sit more than 6 px from any larger blob."""
    lab, sizes = label(m)
    if not len(sizes):
        return m, 0
    big = np.isin(lab, np.flatnonzero(sizes > 3))
    near = dilate(big, 6)
    small = (lab >= 0) & ~big & ~near
    return m & ~small, int(small.sum())


def baseline(m, frac=0.02):
    """Lowest row whose solid run is at least a small share of the frame width."""
    rows = m.sum(1)
    if rows.max() == 0:
        return None
    need = max(3, int(rows.max() * frac))
    ok = np.flatnonzero(rows >= need)
    return int(ok.max())


def foot_x(m, base):
    """Centre of the solid pixels in the bottom 18 % of the frame (the feet / base)."""
    ys = np.flatnonzero(m.any(1))
    top = ys.min(); h = base - top + 1
    band = m[max(top, base - int(h * 0.18)):base + 1]
    xs = np.nonzero(band)[1]
    return float(np.median(xs)) if len(xs) else float(m.shape[1] / 2)


def mass_y(m):
    ys = np.nonzero(m)[0]
    return float(ys.mean())


def frames_for(boss_cfg):
    """Yields (sheet, seq name, row, col0, count, kind)."""
    out = [("body", n, r, c, k, "body") for n, r, c, k in BODY]
    for r, n in enumerate(boss_cfg["atk"]):
        if n:
            out.append(("attacks", "atk-" + n, r, 0, 6, "atk"))
    for r, spec in enumerate(boss_cfg["fx"]):
        for i in range(0, len(spec), 3):
            n, c0, k = spec[i:i + 3]
            out.append(("effects", "fx-" + n, r, c0, k, "fx"))
    return out


def pack(rects, width=2048):
    """Shelf packing, tallest first. rects: list of (w, h). Returns positions and height."""
    order = sorted(range(len(rects)), key=lambda i: -rects[i][1])
    pos = [None] * len(rects); x = y = sh = 0
    for i in order:
        w, h = rects[i]
        if x + w > width:
            x = 0; y += sh + 1; sh = 0
        pos[i] = (x, y); x += w + 1; sh = max(sh, h)
    return pos, y + sh


def build_boss(bid, cfg, src, review):
    report = [f"## {bid} ({cfg['name']})", ""]
    sheets = {}
    for sh in ("body", "attacks", "effects"):
        path = os.path.join(src, cfg[sh])
        im = Image.open(path)
        if im.size != (COLS * CELL, ROWS * CELL):
            raise SystemExit(f"{path}: expected 1536x1024, got {im.size}")
        a = np.asarray(im.convert("RGB")).astype(float)
        rgb, alpha, st = key_out(a)
        cells, notes, _, _ = split_cells(alpha)
        sheets[sh] = (rgb, cells)
        report.append(f"- **{sh}** `{cfg[sh]}`: keyed {st['keyed']} px, unmixed edge {st['unmixed']} px, peeled fringe {st['peeled']} px, magenta-hued pixels left inside the art {st['magenta-left']}.")
        for n in notes:
            report.append(f"  - {n}")
    # Gather frames.
    F = []  # dicts
    issues = []
    for sh, seq, r, c0, k, kind in frames_for(cfg):
        rgb, cells = sheets[sh]
        for i in range(k):
            cell = r * COLS + c0 + i
            m = cells[cell]
            m, specks = tidy(m)
            n = int(m.sum())
            f = {"sheet": sh, "seq": seq, "i": i, "cell": cell, "kind": kind, "n": n, "m": m}
            ys, xs = np.nonzero(m)
            if n < (25 if kind == "fx" else 400):
                f["empty"] = True
                issues.append(f"{seq} frame {i} (r{r+1}c{c0+i+1}): empty or nearly empty ({n} px)")
            else:
                f["bbox"] = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
                cx0, cy0 = (cell % COLS) * CELL, (cell // COLS) * CELL
                bx0, by0, bx1, by1 = f["bbox"]
                if bx0 <= 0 or by0 <= 0 or bx1 >= COLS * CELL or by1 >= ROWS * CELL:
                    issues.append(f"{seq} frame {i}: touches the sheet edge (may be clipped)")
                if kind != "fx":
                    f["base"] = baseline(m)
                    f["foot"] = foot_x(m, f["base"])
                    f["massy"] = mass_y(m)
                    f["h"] = f["base"] - by0 + 1
            F.append(f)
    # Per-sheet scale: body idle vs attack frames 0 and 5 (anticipation start and the end of
    # recovery stand closest to idle). Compared by sqrt of solid area, which poses change less than height.
    def med(vals):
        return float(np.median(vals)) if vals else None
    idle_a = med([f["n"] for f in F if f["seq"] == "idle" and "bbox" in f])
    atk_a = med([f["n"] for f in F if f["kind"] == "atk" and f["i"] in (0, 5) and "bbox" in f])
    atk_scale = 1.0
    if idle_a and atk_a:
        ratio = (idle_a / atk_a) ** 0.5
        report.append(f"- Size check: body idle vs attack rest frames, linear ratio {ratio:.2f}.")
        if abs(ratio - 1) > 0.08:
            atk_scale = round(ratio, 3)
            report.append(f"  - Attack sheet drawn {atk_scale}x in game to match the body sheet (no resampling).")
    # Anchors.
    mode = cfg.get("anchor", "base")
    cellx = lambda f: (f["cell"] % COLS) * CELL
    celly = lambda f: (f["cell"] // COLS) * CELL
    body = [f for f in F if f["kind"] == "body" and "bbox" in f]
    atk = [f for f in F if f["kind"] == "atk" and "bbox" in f]
    AY = 240  # anchor row inside a 256 cell
    ref_foot = med([f["foot"] - cellx(f) for f in body if f["seq"] in ("idle", "move")]) or 128
    ref_mass = med([f["massy"] - celly(f) for f in body if f["seq"] in ("idle", "move")]) or 128
    atk_foot = med([f["foot"] - cellx(f) for f in atk]) if atk else ref_foot
    atk_mass = med([f["massy"] - celly(f) for f in atk]) if atk else ref_mass
    seq_foot = {}
    for f in body:
        if f["seq"] in STEADY:
            seq_foot.setdefault(f["seq"], []).append(f["foot"] - cellx(f))
    drift = {}
    for f in F:
        if "bbox" not in f:
            continue
        if f["kind"] == "fx":
            f["ax"], f["ay"] = cellx(f) + 128, celly(f) + 128
            continue
        if f["kind"] == "body" and f["seq"] in STEADY:
            ax = cellx(f) + med(seq_foot[f["seq"]])
        elif f["kind"] == "body":
            ax = cellx(f) + ref_foot
        else:
            ax = cellx(f) + atk_foot + 0  # attack sheet shifted as a whole
        if mode == "mass" and f["seq"] not in ("death", "remains"):
            # Hovering boss: steady the body's centre of mass; the anchor is the shadow point below it.
            m0 = ref_mass if f["kind"] == "body" else atk_mass
            ay = f["massy"] + (AY - m0)
        else:
            ay = f["base"]
        f["ax"], f["ay"] = ax, ay
        drift.setdefault(f["seq"], []).append(f["base"] - celly(f))
    for s, v in drift.items():
        if max(v) - min(v) > 6:
            report.append(f"- Baseline drift in {s}: {min(v)}..{max(v)} px inside the cell (normalised).")
    # Facing check: art faces right, so the head/front mass should sit right of the foot centre for most frames.
    lefty = [f for f in body if f["seq"] in ("idle", "move") and np.nonzero(f["m"])[1].mean() < f["foot"] - 25]
    if len(lefty) >= 2:
        issues.append(f"idle/move: {len(lefty)} frames lean left of their feet; check the facing")
    # Fallbacks for empty frames: nearest non-empty frame of the same sequence.
    for f in F:
        if f.get("empty"):
            same = [g for g in F if g["seq"] == f["seq"] and "bbox" in g]
            if same:
                g = min(same, key=lambda g: abs(g["i"] - f["i"]))
                f["use"] = g
                issues.append(f"  -> {f['seq']} frame {f['i']} uses frame {g['i']} instead")
    # Pack.
    real = [f for f in F if "bbox" in f]
    pad = 1
    rects = [(f["bbox"][2] - f["bbox"][0] + 2 * pad, f["bbox"][3] - f["bbox"][1] + 2 * pad) for f in real]
    pos, H = pack(rects)
    W = 2048
    atlas = np.zeros((H, W, 4), np.uint8)
    for f, (px, py) in zip(real, pos):
        x0, y0, x1, y1 = f["bbox"]
        rgb = sheets[f["sheet"]][0]
        sub = rgb[y0:y1, x0:x1].round().clip(0, 255).astype(np.uint8)
        a = f["m"][y0:y1, x0:x1]
        tile = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        tile[..., :3] = sub; tile[..., 3] = a * 255
        tile[~a] = 0
        atlas[py + pad:py + pad + y1 - y0, px + pad:px + pad + x1 - x0] = tile
        f["rect"] = [px + pad, py + pad, x1 - x0, y1 - y0]
        f["off"] = [round(x0 - f["ax"]), round(y0 - f["ay"])]
        # Front point: the art's rightmost reach (fist, mouth, horn). Attacks place hitboxes and effects there.
        ys, xs = np.nonzero(f["m"])
        xm = xs.max(); sel = xs >= xm - 4
        f["front"] = [round(xm - f["ax"]), round(float(np.median(ys[sel])) - f["ay"])]
    used_w = max(r[0] + r[2] for r in (f["rect"] for f in real)) + 1
    atlas = atlas[:, :used_w]
    os.makedirs(OUT, exist_ok=True)
    # 256-colour palette, no dithering: about a quarter of the size, edges and alpha unchanged.
    Image.fromarray(atlas).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(os.path.join(OUT, cfg["name"] + ".png"), optimize=True)
    seqs = {}
    for f in F:
        g = f.get("use", f) if "bbox" not in f else f
        if "bbox" not in g:
            continue
        seqs.setdefault(f["seq"], []).append(g["rect"] + g["off"] + g["front"])
    js = {"file": f"assets/sprites/bosses/{cfg['name']}.png", "atkScale": atk_scale, "seq": seqs}
    with open(os.path.join(OUT, cfg["name"] + ".json"), "w") as fh:
        json.dump(js, fh, separators=(",", ":"))
    report.append(f"- Atlas {used_w}x{H}, {len(real)} frames.")
    if issues:
        report.append("- Frame issues:")
        report += [f"  - {s}" for s in issues]
    report.append("")
    if review:
        review_sheet(bid, cfg, F, review)
    return report


def review_sheet(bid, cfg, F, out):
    """Contact sheet: every frame on grey with its anchor cross, label underneath."""
    from PIL import ImageDraw
    seqs = []
    for f in F:
        if not seqs or seqs[-1][0] != f["seq"]:
            seqs.append((f["seq"], []))
        seqs[-1][1].append(f)
    cw, ch = 180, 200
    perrow = 8
    lines = []
    for s, fs in seqs:
        for i in range(0, len(fs), perrow):
            lines.append((s, fs[i:i + perrow]))
    img = Image.new("RGB", (perrow * cw, len(lines) * ch), (70, 70, 80))
    d = ImageDraw.Draw(img)
    atlas = Image.open(os.path.join(OUT, cfg["name"] + ".png")).convert("RGBA")
    js = json.load(open(os.path.join(OUT, cfg["name"] + ".json")))
    for li, (s, fs) in enumerate(lines):
        for j, f in enumerate(fs):
            ox, oy = j * cw, li * ch
            d.rectangle([ox, oy, ox + cw - 1, oy + ch - 1], outline=(50, 50, 60))
            k = js["seq"][s][f["i"]] if f["i"] < len(js["seq"].get(s, [])) else None
            sc = 0.6
            axp, ayp = ox + cw // 2, oy + (ch // 2 if f["kind"] == "fx" else ch - 30)
            if k:
                x, y, w, h, fx, fy = k[:6]
                t = atlas.crop((x, y, x + w, y + h)).resize((max(1, int(w * sc)), max(1, int(h * sc))), Image.NEAREST)
                img.paste(t, (int(axp + fx * sc), int(ayp + fy * sc)), t)
            d.line([axp - 6, ayp, axp + 6, ayp], fill=(0, 255, 120)); d.line([axp, ayp - 6, axp, ayp + 6], fill=(0, 255, 120))
            tag = f"{s} {f['i']}" + (" EMPTY" if f.get("empty") else "")
            d.text((ox + 3, oy + ch - 14), tag, fill=(255, 90, 90) if f.get("empty") else (230, 230, 230))
    img.save(os.path.join(out, f"review-{cfg['name']}.png"))


def main():
    args = sys.argv[1:]
    review = None
    if "--review" in args:
        i = args.index("--review"); review = args[i + 1]; del args[i:i + 2]
        os.makedirs(review, exist_ok=True)
    man = json.load(open(os.path.join(HERE, "sheets.json")))
    src = os.path.expanduser(args[0] if args else man["src"])
    only = os.environ.get("ONLY")
    rep = ["# Boss sheet import report", "", "Written by `tools/bosses/build.py`. Originals are read from the source folder and never changed.", ""]
    for bid, cfg in man["bosses"].items():
        if only and bid != only:
            continue
        print("building", bid, flush=True)
        rep += build_boss(bid, cfg, src, review)
    if not only:
        with open(os.path.join(HERE, "REPORT.md"), "w") as fh:
            fh.write("\n".join(rep) + "\n")
    else:
        print("\n".join(rep))


if __name__ == "__main__":
    main()
