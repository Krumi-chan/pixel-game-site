"use strict";
// Weapon sheet -> clean pixel atlas.
//   node tools/weapons/build.js [sheet] [--preview out.png]
// Reads assets/weapons-raw/weapons.webp (12 x 8 cells of 128 px on magenta, columns 1-8 used):
//   rows 1-7: sword, staff, dagger, bow, axe, mace, spear. Columns 1-4: tiers +0 +4 +7 +10 (pointing right),
//   columns 5-7: a 3-frame shine loop for +10, column 8: a 45 degree shop icon. Row 8: the Paladin shield, 4 tiers.
// Writes assets/sprites/weapons.png (every sprite trimmed, packed in rows) and assets/sprites/weapons.json
// (rects plus the grip pivot, in art pixels from the rect's top-left). Same approach as tools/hero/build.js:
// key out the magenta and its pink fringe, find the art-pixel size, snap to that grid, quantize to a small palette.
// WebP input is decoded with macOS `sips`, or Python Pillow if sips is missing. No npm packages.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "../..");
const args = process.argv.slice(2), pi = args.indexOf("--preview");
const PREVIEW = pi >= 0 ? args.splice(pi, 2)[1] : null;
const SRC = args[0] || path.join(ROOT, "assets/weapons-raw/weapons.webp");
const OUT_PNG = path.join(ROOT, "assets/sprites/weapons.png"), OUT_JSON = path.join(ROOT, "assets/sprites/weapons.json");
const CELL = 128, NCOL = 24; // NCOL: palette size (plus the key)
const WEAPONS = ["sword", "staff", "dagger", "bow", "axe", "mace", "spear"];
// Where the hand holds the weapon, as a fraction along the brown handle (0 = butt end, 1 = head end).
const GRIP = { sword: .5, staff: .45, dagger: .5, axe: .3, mace: .3, spear: .4 };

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
const KEYC = [255, 0, 255], KEY = 0;
const isKey = (c) => d2(c, KEYC) < 75 ** 2 || (c[0] > 215 && c[2] > 200 && c[1] < 150 && c[0] - c[1] > 90); // magenta and its light-pink blends

const CELLS = [];
WEAPONS.forEach((w, r) => { for (let c = 0; c < 8; c++) CELLS.push({ w, r, c, x0: c * CELL, y0: r * CELL }) });
for (let c = 0; c < 4; c++) CELLS.push({ w: "shield", r: 7, c, x0: c * CELL, y0: 7 * CELL });

// 1. Palette: k-means over clean (flat 3x3) non-key pixels of the used cells, seeded by a greedy farthest-point pick.
const PAL = [{ c: KEYC }];
{
  const samp = [];
  for (const cl of CELLS) for (let y = cl.y0 + 1; y < cl.y0 + CELL - 1; y++) for (let x = cl.x0 + 1; x < cl.x0 + CELL - 1; x++) {
    const c = at(x, y); if (isKey(c)) continue;
    let flat = true; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (d2(c, at(x + dx, y + dy)) > 20 ** 2) flat = false;
    if (flat) samp.push(c);
  }
  // darkest first (the outline), then farthest-point seeds
  const seeds = [samp.reduce((a, c) => (c[0] + c[1] + c[2] < a[0] + a[1] + a[2] ? c : a))];
  const dmin = samp.map((c) => d2(c, seeds[0]));
  while (seeds.length < NCOL) { let bi = 0; dmin.forEach((d, i) => { if (d > dmin[bi]) bi = i }); seeds.push(samp[bi]); samp.forEach((c, i) => { dmin[i] = Math.min(dmin[i], d2(c, samp[bi])) }) }
  const P = seeds.map((c) => c.slice());
  for (let it = 0; it < 14; it++) {
    const sum = P.map(() => [0, 0, 0, 0]);
    for (const c of samp) { let k = 0, bd = Infinity; P.forEach((p, i) => { const d = d2(c, p); if (d < bd) { bd = d; k = i } }); const s = sum[k]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++ }
    sum.forEach((s, k) => { if (s[3]) P[k] = s.slice(0, 3).map((v) => Math.round(v / s[3])) });
  }
  P.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]).forEach((c) => PAL.push({ c }));
}
const OUTLINE = 1; // darkest colour
const nearest = (c) => { let b = 1, bd = Infinity; for (let i = 1; i < PAL.length; i++) { const d = d2(c, PAL[i].c); if (d < bd) { bd = d; b = i } } return b };
// Pink fringe: a blend of magenta and the dark outline. Mostly-key blends vote key, the rest outline.
function fringe(c) {
  const O = PAL[OUTLINE].c, M = KEYC, d = [M[0] - O[0], M[1] - O[1], M[2] - O[2]], v = [c[0] - O[0], c[1] - O[1], c[2] - O[2]];
  const t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2);
  if (t < 0.25 || t > 1.3) return -1;
  return d2(c, [O[0] + t * d[0], O[1] + t * d[1], O[2] + t * d[2]]) < 45 ** 2 ? (t > 0.5 ? KEY : OUTLINE) : -1;
}
const classify = (c) => (isKey(c) ? KEY : (() => { const f = fringe(c); return f >= 0 ? f : nearest(c) })());

// 2. Art-pixel size: phase coherence of edge positions across every used cell.
function edges(x0, y0, w, h) {
  const gx = new Float64Array(w), gy = new Float64Array(h);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const c = at(x, y);
    if (x + 1 < x0 + w) { const n = at(x + 1, y); gx[x - x0 + 1] += Math.abs(c[0] - n[0]) + Math.abs(c[1] - n[1]) + Math.abs(c[2] - n[2]) }
    if (y + 1 < y0 + h) { const n = at(x, y + 1); gy[y - y0 + 1] += Math.abs(c[0] - n[0]) + Math.abs(c[1] - n[1]) + Math.abs(c[2] - n[2]) }
  }
  return [gx, gy];
}
const coh = (g, p) => { let re = 0, im = 0, s = 0; for (let i = 0; i < g.length; i++) { re += g[i] * Math.cos(2 * Math.PI * i / p); im += g[i] * Math.sin(2 * Math.PI * i / p); s += g[i] } return s ? [Math.hypot(re, im) / s, Math.atan2(im, re)] : [0, 0] };
for (const cl of CELLS) [cl.gx, cl.gy] = edges(cl.x0, cl.y0, CELL, CELL);
let PX = 4, best = -1;
for (let p = 2.5; p <= 7; p += 0.01) { let s = 0; for (const cl of CELLS) s += coh(cl.gx, p)[0] + coh(cl.gy, p)[0]; if (s > best) { best = s; PX = p } }
PX = Math.round(PX * 100) / 100;

// 3. Snap each cell to its own grid phase; each art pixel takes the majority class of the inner part of its block.
function snap(cl) {
  const ph = (g) => { const a = coh(g, PX)[1]; return ((a / (2 * Math.PI)) * PX + PX) % PX };
  const ox = ph(cl.gx), oy = ph(cl.gy), W = Math.floor((CELL - ox) / PX), H = Math.floor((CELL - oy) / PX);
  const g = new Uint8Array(W * H), m = PX * 0.25;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const votes = new Float64Array(PAL.length);
    for (let y = Math.ceil(oy + by * PX + m); y < oy + (by + 1) * PX - m; y++) for (let x = Math.ceil(ox + bx * PX + m); x < ox + (bx + 1) * PX - m; x++) votes[classify(at(cl.x0 + x, cl.y0 + y))]++;
    let k = 0; votes.forEach((v, i) => { if (v > votes[k]) k = i }); g[by * W + bx] = k;
  }
  return { W, H, g, ox, oy };
}
// Tidy: fill single-pixel holes, drop specks of under 3 pixels (shine sparkles are bigger and survive).
function tidy(f) {
  const { W, H, g } = f, o = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] !== KEY;
  const out = g.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!o(x, y) && [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([dx, dy]) => o(x + dx, y + dy))) out[y * W + x] = OUTLINE;
  const lab = new Int32Array(W * H).fill(-1), blobs = [];
  for (let s = 0; s < W * H; s++) {
    if (out[s] === KEY || lab[s] >= 0) continue;
    const id = blobs.length, st = [s], pts = []; lab[s] = id;
    while (st.length) { const q = st.pop(); pts.push(q); const x = q % W, y = (q / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && out[j] !== KEY && lab[j] < 0) { lab[j] = id; st.push(j) } } }
    blobs.push(pts);
  }
  for (const b of blobs) if (b.length < 3) for (const q of b) out[q] = KEY;
  f.g = out; return f;
}
// Trim to the opaque box.
function trim(f) {
  const { W, H, g } = f; let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y * W + x] !== KEY) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, t = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = g[(y + y0) * W + x + x0];
  return { w, h, g: t, cx: (CELL / 2 - f.ox) / PX - x0, cy: (CELL / 2 - f.oy) / PX - y0 };
}
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const isBrown = (c) => c[0] > c[1] + 15 && c[1] > c[2] - 5 && c[0] - c[2] > 30 && c[0] < 200 && lum(c) > 45; // wood and leather
// Grip pivot, in art pixels from the trimmed top-left. Long weapons: a fraction along the brown handle on the shaft row.
// Bow (drawn upright, back to the right): the middle of the grip wrap on the middle row. Shield: its centre.
function grip(t, w) {
  const { w: W, h: H, g } = t;
  if (w === "shield") return [W / 2, H / 2];
  if (w === "bow") { const y = Math.floor(H / 2); let xr = 0; for (let x = 0; x < W; x++) if (g[y * W + x] !== KEY) xr = x; return [xr - 1.5, y + .5] }
  let bx0 = W, bx1 = -1; const rows = new Float64Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = g[y * W + x]; if (k !== KEY && isBrown(PAL[k].c)) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); rows[y]++ } }
  if (bx1 < 0) return [t.cx, t.cy];
  let sy = 0, n = 0; rows.forEach((v, y) => { sy += v * y; n += v });
  return [Math.round(bx0 + GRIP[w] * (bx1 - bx0)) + .5, Math.round(sy / n) + .5];
}

const sprites = CELLS.map((cl) => { const t = trim(tidy(snap(cl))); t.w0 = cl.w; t.c = cl.c; if (cl.c < 7 || cl.w === "shield") t.p = grip(t, cl.w); return t });
// Shine frames and the +10 tier share one pivot (they are the same weapon); icons pivot on their centre.
for (const w of WEAPONS) { const s = sprites.filter((t) => t.w0 === w), base = s[3]; for (let c = 4; c < 7; c++) s[c].p = [base.p[0] + (s[c].cx - base.cx), base.p[1] + (s[c].cy - base.cy)]; s[7].p = [s[7].w / 2, s[7].h / 2] }

/* ---------- Pack: one row per weapon ---------- */
const PAD = 1, rowsOf = [...WEAPONS, "shield"].map((w) => sprites.filter((t) => t.w0 === w));
let AW = 0, AH = 0; const rowY = [];
for (const r of rowsOf) { rowY.push(AH); AH += Math.max(...r.map((t) => t.h)) + PAD; AW = Math.max(AW, r.reduce((a, t) => a + t.w + PAD, 0)) }
const atlas = Buffer.alloc(AW * AH * 4);
rowsOf.forEach((r, ri) => { let x = 0; for (const t of r) {
  t.r = [x, rowY[ri], t.w, t.h];
  for (let y = 0; y < t.h; y++) for (let xx = 0; xx < t.w; xx++) { const k = t.g[y * t.w + xx]; if (k === KEY) continue; const i = ((rowY[ri] + y) * AW + x + xx) * 4; atlas[i] = PAL[k].c[0]; atlas[i + 1] = PAL[k].c[1]; atlas[i + 2] = PAL[k].c[2]; atlas[i + 3] = 255 }
  x += t.w + PAD } });
fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true });
writePNG(OUT_PNG, AW, AH, atlas);
const S = (t) => ({ r: t.r, p: t.p.map((v) => Math.round(v * 2) / 2) });
const json = { file: "assets/sprites/weapons.png", artPx: PX, tiers: [0, 4, 7, 10], shineMs: 140, weapons: {} };
for (const w of WEAPONS) { const s = sprites.filter((t) => t.w0 === w); json.weapons[w] = { tiers: s.slice(0, 4).map(S), shine: s.slice(4, 7).map(S), icon: S(s[7]) } }
json.shield = sprites.filter((t) => t.w0 === "shield").map(S);
fs.writeFileSync(OUT_JSON, JSON.stringify(json, (k, v) => (Array.isArray(v) && v.every((x) => typeof x === "number") ? JSON.stringify(v) : v), 1).replace(/"(\[[-\d.,]*\])"/g, "$1") + "\n");
console.log(`art pixel ${PX} px; ${sprites.length} sprites; atlas ${AW}x${AH}; ${PAL.length - 1} colours`);
console.log(WEAPONS.map((w) => `${w} ${json.weapons[w].tiers.map((t) => `${t.r[2]}x${t.r[3]}@${t.p}`).join(" ")}`).join("\n"));

// Optional review sheet: atlas at 6x on a checker, grip pivots marked in cyan.
if (PREVIEW) {
  const K = 6, w = AW * K, h = AH * K, px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (((y / K) | 0) * AW + ((x / K) | 0)) * 4, o = (y * w + x) * 4, ch = ((x >> 3) + (y >> 3)) & 1 ? 92 : 80;
    if (atlas[i + 3]) atlas.copy(px, o, i, i + 4); else { px[o] = ch; px[o + 1] = ch - 8; px[o + 2] = ch + 14; px[o + 3] = 255 }
  }
  for (const t of sprites) { const X = Math.round((t.r[0] + t.p[0]) * K), Y = Math.round((t.r[1] + t.p[1]) * K);
    for (let y = Y - 2; y <= Y + 2; y++) for (let x = X - 2; x <= X + 2; x++) if (x >= 0 && y >= 0 && x < w && y < h) { const o = (y * w + x) * 4; px[o] = 0; px[o + 1] = 230; px[o + 2] = 255 } }
  writePNG(PREVIEW, w, h, px); console.log("preview", PREVIEW);
}
