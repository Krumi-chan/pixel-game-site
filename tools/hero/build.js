"use strict";
// Hero sprite sheet -> clean pixel atlas.
//   node tools/hero/build.js [sheet] [--preview out.png]
// Reads assets/hero-raw/hero-all.webp (12 x 8 cells of 128 px on magenta), writes
// assets/sprites/hero.png (one row per animation, every frame the same size, feet on one anchor)
// and assets/sprites/hero.json (frame rects, foot anchor and hand anchor per frame).
// WebP input is decoded with macOS `sips`, or Python Pillow if sips is missing. No npm packages.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "../..");
const args = process.argv.slice(2), pi = args.indexOf("--preview");
const PREVIEW = pi >= 0 ? args.splice(pi, 2)[1] : null;
const SRC = args[0] || path.join(ROOT, "assets/hero-raw/hero-all.webp");
const OUT_PNG = path.join(ROOT, "assets/sprites/hero.png"), OUT_JSON = path.join(ROOT, "assets/sprites/hero.json");
const CELL = 128;

// Cells by row, left to right: [name, frames, ms per frame]. Sides are drawn facing right; mirror for left.
const LAYOUT = [
  [["idle-down", 4, 220], ["idle-up", 4, 220], ["idle-right", 4, 220]],
  [["run-down", 6, 95], ["run-up", 6, 95]],
  [["run-right", 6, 95], ["stop-right", 3, 80], ["stop-down", 3, 80]],
  [["roll-down", 6, 50], ["roll-right", 6, 50]],
  [["roll-up", 6, 50], ["jump-right", 5, 100], [null, 1]],
  [["attack-down", 4, 45], ["attack-up", 4, 45], ["attack-right", 4, 45]],
  [["cast-right", 4, 90], ["guard-right", 3, 90], ["hurt-down", 2, 120], ["charge-right", 3, 140]],
  [["death-down", 6, 130], ["drink", 2, 250], ["pickup", 2, 200], ["levelup", 2, 300]],
];

// Palette sampled from the sheet (k-means on clean pixels), then refined on this sheet below.
// Index 0 is the magenta key.
const SEED = [
  ["key", "#ff00ff"], ["outline", "#1e0822"], ["hair-dark", "#3f1b30"], ["hair", "#5f2f3a"], ["hair-light", "#82464a"], ["hair-shine", "#a56f71"],
  ["skin", "#f5cebf"], ["blush", "#e8919c"], ["cape", "#d34b5e"], ["cape-dark", "#8f2c48"],
  ["tunic", "#5d6fba"], ["tunic-dark", "#48427f"], ["boots", "#6a3a2a"], ["gold", "#f2c84a"],
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PAL = SEED.map(([n, h]) => ({ n, c: hex(h) }));
const KEY = 0, IDX = Object.fromEntries(PAL.map((p, i) => [p.n, i]));

/* ---------- PNG in and out (zlib only) ---------- */
function readPNG(buf) {
  let p = 8, w, h, ct, bd, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString("ascii", p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; if (d[12]) throw Error("interlaced PNG") }
    else if (type === "IDAT") idat.push(d);
    else if (type === "IEND") break;
    p += 12 + len;
  }
  if (bd !== 8 || (ct !== 2 && ct !== 6)) throw Error(`unsupported PNG (bit depth ${bd}, colour type ${ct})`);
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), st = w * bpp, px = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(st);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], row = Buffer.from(raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1)));
    for (let i = 0; i < st; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      row[i] = (row[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) px[(y * w + x) * 4 + k] = k < bpp ? row[x * bpp + k] : 255;
    prev = row;
  }
  return { w, h, px };
}
const CRC = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n });
const crc = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 };
function writePNG(file, w, h, px) {
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
}
function loadSheet(file) {
  if (!/\.webp$/i.test(file)) return readPNG(fs.readFileSync(file));
  const tmp = path.join(os.tmpdir(), `hero-sheet-${process.pid}.png`);
  try { execFileSync("sips", ["-s", "format", "png", file, "--out", tmp], { stdio: "ignore" }) }
  catch { execFileSync("python3", ["-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2])", file, tmp]) }
  const img = readPNG(fs.readFileSync(tmp)); fs.unlinkSync(tmp); return img;
}

/* ---------- Analysis ---------- */
const img = loadSheet(SRC);
if (img.w !== CELL * 12 || img.h !== CELL * 8) throw Error(`expected a 1536 x 1024 sheet, got ${img.w} x ${img.h}`);
const at = (x, y) => { const i = (y * img.w + x) * 4; return [img.px[i], img.px[i + 1], img.px[i + 2]] };
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// Pink fringe: a blend of the magenta key and the dark outline. Mostly-key blends vote key, the rest outline.
function fringe(c) {
  const O = PAL[IDX.outline].c, M = PAL[KEY].c, d = [M[0] - O[0], M[1] - O[1], M[2] - O[2]], v = [c[0] - O[0], c[1] - O[1], c[2] - O[2]];
  const t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2);
  if (t < 0.2 || t > 1.2) return -1;
  return d2(c, [O[0] + t * d[0], O[1] + t * d[1], O[2] + t * d[2]]) < 40 ** 2 ? (t > 0.45 ? KEY : IDX.outline) : -1;
}
const nearest = (c) => { let b = 0, bd = Infinity; PAL.forEach((p, i) => { const d = d2(c, p.c); if (d < bd) { bd = d; b = i } }); return b };

// 1. Refine the palette: k-means over "clean" pixels (flat 3x3 neighbourhood), magenta kept fixed.
{
  const samp = [];
  for (let y = 1; y < img.h - 1; y += 2) for (let x = 1; x < img.w - 1; x += 2) {
    const c = at(x, y); if (d2(c, PAL[KEY].c) < 90 ** 2 || fringe(c) >= 0) continue;
    let flat = true; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (d2(c, at(x + dx, y + dy)) > 18 ** 2) flat = false;
    if (flat) samp.push(c);
  }
  for (let it = 0; it < 12; it++) {
    const sum = PAL.map(() => [0, 0, 0, 0]);
    for (const c of samp) { const k = nearest(c); if (d2(c, PAL[k].c) > 60 ** 2) continue; const s = sum[k]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++ }
    sum.forEach((s, k) => { if (k !== KEY && s[3] > 30) PAL[k].c = s.slice(0, 3).map((v) => Math.round(v / s[3])) });
  }
}

// 2. Art-pixel size: phase coherence of edge positions across every cell (the sheet aims at ~3-4 screen px per art pixel).
function edges(x0, y0, w, h) {
  const gx = new Float64Array(w), gy = new Float64Array(h);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const c = at(x, y);
    if (x + 1 < x0 + w) { const n = at(x + 1, y); gx[x - x0 + 1] += Math.abs(c[0] - n[0]) + Math.abs(c[1] - n[1]) + Math.abs(c[2] - n[2]) }
    if (y + 1 < y0 + h) { const n = at(x, y + 1); gy[y - y0 + 1] += Math.abs(c[0] - n[0]) + Math.abs(c[1] - n[1]) + Math.abs(c[2] - n[2]) }
  }
  return [gx, gy]; // g[i] = edge between pixel i-1 and i
}
const coh = (g, p) => { let re = 0, im = 0, s = 0; for (let i = 0; i < g.length; i++) { re += g[i] * Math.cos(2 * Math.PI * i / p); im += g[i] * Math.sin(2 * Math.PI * i / p); s += g[i] } return s ? [Math.hypot(re, im) / s, Math.atan2(im, re)] : [0, 0] };
const CELLS = [];
LAYOUT.forEach((row, r) => { let c = 0; for (const [name, n] of row) { for (let i = 0; i < n; i++, c++) if (name) CELLS.push({ name, i, x0: c * CELL, y0: r * CELL }) } });
for (const cl of CELLS) [cl.gx, cl.gy] = edges(cl.x0, cl.y0, CELL, CELL);
let PX = 4, best = -1;
for (let p = 2.5; p <= 7; p += 0.01) { let s = 0; for (const cl of CELLS) s += coh(cl.gx, p)[0] + coh(cl.gy, p)[0]; if (s > best) { best = s; PX = p } }
PX = Math.round(PX * 100) / 100;

// 3. Snap every cell to its own grid phase and vote each art pixel from the inner part of its block.
function snap(cl) {
  const ph = (g) => { const a = coh(g, PX)[1]; return ((a / (2 * Math.PI)) * PX + PX) % PX }; // edges sit at phase + k * PX
  const ox = ph(cl.gx), oy = ph(cl.gy), W = Math.floor((CELL - ox) / PX), H = Math.floor((CELL - oy) / PX);
  const g = new Uint8Array(W * H), m = PX * 0.25;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const votes = new Float64Array(PAL.length);
    for (let y = Math.ceil(oy + by * PX + m); y < oy + (by + 1) * PX - m; y++) for (let x = Math.ceil(ox + bx * PX + m); x < ox + (bx + 1) * PX - m; x++) {
      const c = at(cl.x0 + x, cl.y0 + y), fr = fringe(c);
      votes[fr >= 0 ? fr : nearest(c)]++;
    }
    let k = 0; votes.forEach((v, i) => { if (v > votes[k]) k = i }); g[by * W + bx] = k;
  }
  return { W, H, g, ox, oy };
}
// Tidy: drop opaque specks touching no other opaque pixel, fill single-pixel holes.
function tidy(f) {
  const { W, H, g } = f, o = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] !== KEY;
  const out = g.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dx, dy]) => o(x + dx, y + dy)).length;
    if (o(x, y) && n === 0) out[y * W + x] = KEY;
    if (!o(x, y) && n === 4) out[y * W + x] = IDX.outline;
  }
  // Lossy-compression specks: a lone pixel whose neighbours mostly agree takes their colour (eyes and buckle stay).
  const sp = out.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = sp[y * W + x]; if (k === KEY || k === IDX.outline || k === IDX.gold) continue;
    const nb = [sp[y * W + x - 1], sp[y * W + x + 1], sp[(y - 1) * W + x], sp[(y + 1) * W + x]];
    if (nb.includes(k)) continue;
    const m = nb.find((v) => nb.filter((u) => u === v).length >= 3);
    if (m !== undefined && m !== KEY) out[y * W + x] = m;
  }
  // Largest connected blob only: kills stray noise left in the cell.
  const lab = new Int32Array(W * H).fill(-1), sizes = [];
  for (let s = 0; s < W * H; s++) {
    if (out[s] === KEY || lab[s] >= 0) continue;
    const id = sizes.length, st = [s]; lab[s] = id; let n = 0;
    while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && out[j] !== KEY && lab[j] < 0) { lab[j] = id; st.push(j) } } }
    sizes.push(n);
  }
  const big = sizes.indexOf(Math.max(...sizes));
  for (let s = 0; s < W * H; s++) if (lab[s] >= 0 && sizes[lab[s]] < sizes[big] * 0.15) out[s] = KEY;
  f.g = out; return f;
}
// Foot: bottom row of the art; centre: mean x of the body without the cape (the cape trails and would skew it).
function measure(f) {
  const { W, H, g } = f; let x0 = W, x1 = -1, y0 = H, y1 = -1, sx = 0, n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = g[y * W + x]; if (k === KEY) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    if (k !== IDX.cape && k !== IDX["cape-dark"]) { sx += x; n++ } }
  Object.assign(f, { x0, x1, y0, y1, fx: Math.round(n ? sx / n : (x0 + x1) / 2), fy: y1 + 1 });
  return f;
}
// Hand: skin blobs in the lower part of the body (the face is the big skin blob up top). Weapons go in the front hand.
function hand(f, dir) {
  const { W, H, g } = f, seen = new Uint8Array(W * H), blobs = [], skin = (k) => k === IDX.skin;
  for (let s = 0; s < W * H; s++) {
    if (!skin(g[s]) || seen[s]) continue;
    const st = [s]; seen[s] = 1; const pts = [];
    while (st.length) { const q = st.pop(); pts.push(q); const x = q % W, y = (q / W) | 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && !seen[j] && skin(g[j])) { seen[j] = 1; st.push(j) } } }
    // The face touches hair and blush; a fist only touches outline, tunic and cape.
    const touchesFace = pts.some((q) => { const x = q % W, y = (q / W) | 0; return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const k = g[(y + dy) * W + x + dx]; return k === IDX.blush }) });
    if (touchesFace) continue;
    const cx = pts.reduce((a, q) => a + (q % W), 0) / pts.length, cy = pts.reduce((a, q) => a + ((q / W) | 0), 0) / pts.length;
    blobs.push({ n: pts.length, cx, cy });
  }
  const hgt = f.y1 - f.y0 + 1, cands = blobs.filter((b) => b.n <= 12 && b.cy > f.y0 + hgt * 0.45);
  if (!cands.length) return null;
  const b = cands.reduce((a, c) => (c.cx > a.cx ? c : a)); // screen-right hand: the front hand on side views
  return [Math.round(b.cx), Math.round(b.cy)];
}

const frames = CELLS.map((cl) => { const f = measure(tidy(snap(cl))); f.name = cl.name; f.i = cl.i; f.hand = hand(f, cl.name.split("-")[1]); return f });

/* ---------- Pack: one row per animation, common foot anchor ---------- */
let L = 0, R = 0, U = 0;
for (const f of frames) { L = Math.max(L, f.fx - f.x0); R = Math.max(R, f.x1 + 1 - f.fx); U = Math.max(U, f.fy - f.y0) }
const PAD = 1, FW = Math.max(L, R) * 2 + PAD * 2, FH = U + PAD * 2, AX = FW / 2, AY = U + PAD;
const anims = {}, rows = [];
for (const f of frames) { if (!anims[f.name]) { anims[f.name] = { row: rows.length, frames: 0 }; rows.push([]) } rows[anims[f.name].row].push(f); anims[f.name].frames++ }
const cols = Math.max(...rows.map((r) => r.length)), AW = cols * FW, AH = rows.length * FH, atlas = Buffer.alloc(AW * AH * 4);
const ms = Object.fromEntries(LAYOUT.flat().filter((l) => l[0]).map((l) => [l[0], l[2]]));
rows.forEach((row, r) => {
  const a = anims[row[0].name]; a.ms = ms[row[0].name]; a.rects = []; a.hand = [];
  row.forEach((f, c) => {
    const dx = c * FW + AX - f.fx, dy = r * FH + AY - f.fy;
    for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) {
      const k = f.g[y * f.W + x]; if (k === KEY) continue;
      const X = dx + x, Y = dy + y; if (X < c * FW || Y < r * FH || X >= (c + 1) * FW || Y >= (r + 1) * FH) continue;
      const i = (Y * AW + X) * 4; atlas[i] = PAL[k].c[0]; atlas[i + 1] = PAL[k].c[1]; atlas[i + 2] = PAL[k].c[2]; atlas[i + 3] = 255;
    }
    a.rects.push([c * FW, r * FH, FW, FH]);
    a.hand.push(f.hand ? [f.hand[0] - f.fx, f.hand[1] - f.fy] : null); // relative to the foot anchor, in art pixels
  });
  // Hidden hands (rolls, back views): borrow the nearest frame's hand, else the idle hand for that facing.
  a.found = a.hand.filter(Boolean).length;
  a.hand = a.hand.map((h, i) => h || a.hand.map((g, j) => [g, Math.abs(i - j)]).filter((e) => e[0]).sort((p, q) => p[1] - q[1]).map((e) => e[0])[0] || null);
});
const idleHand = (n) => { const dir = n.split("-")[1] || "down", a = anims["idle-" + (dir === "up" ? "down" : dir)] || anims["idle-down"]; return a.hand.find(Boolean) || [5, -9] };
Object.entries(anims).forEach(([n, a]) => { a.hand = a.hand.map((h) => h || idleHand(n)) });
fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true });
writePNG(OUT_PNG, AW, AH, atlas);
const json = {
  file: "assets/sprites/hero.png", fw: FW, fh: FH, anchor: [AX, AY], artPx: PX,
  palette: Object.fromEntries(PAL.slice(1).map((p) => [p.n, "#" + p.c.map((v) => v.toString(16).padStart(2, "0")).join("")])),
  anims: Object.fromEntries(Object.entries(anims).map(([n, a]) => [n, { row: a.row, frames: a.frames, ms: a.ms, rects: a.rects, hand: a.hand }])),
};
fs.writeFileSync(OUT_JSON, JSON.stringify(json, (k, v) => (Array.isArray(v) && v.every((x) => typeof x === "number") ? JSON.stringify(v) : v), 1).replace(/"(\[[-\d,]*\])"/g, "$1") + "\n");
console.log(`art pixel ${PX} px; ${frames.length} frames; cell ${FW}x${FH}, anchor ${AX},${AY}; atlas ${AW}x${AH}`);
console.log("hands found:", Object.entries(anims).map(([n, a]) => `${n} ${a.found}/${a.frames}`).join(", "));

// Optional review sheet: atlas at 6x on a checker, hand anchors marked.
if (PREVIEW) {
  const S = 6, w = AW * S, h = AH * S, px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (((y / S) | 0) * AW + ((x / S) | 0)) * 4, o = (y * w + x) * 4, ch = ((x >> 3) + (y >> 3)) & 1 ? 92 : 80;
    if (atlas[i + 3]) atlas.copy(px, o, i, i + 4); else { px[o] = ch; px[o + 1] = ch - 8; px[o + 2] = ch + 14; px[o + 3] = 255 }
    if (x % (FW * S) === 0 || y % (FH * S) === 0) { px[o] = 40; px[o + 1] = 30; px[o + 2] = 50 }
  }
  const dot = (X, Y, c) => { for (let y = Y * S + 1; y < Y * S + S - 1; y++) for (let x = X * S + 1; x < X * S + S - 1; x++) { const o = (y * w + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2] } };
  for (const a of Object.values(anims)) a.rects.forEach((rc, c) => { dot(rc[0] + AX, rc[1] + AY, [0, 255, 120]); const hd = a.hand[c]; if (hd) dot(rc[0] + AX + hd[0], rc[1] + AY + hd[1], [0, 220, 255]) });
  writePNG(PREVIEW, w, h, px); console.log("preview", PREVIEW);
}
