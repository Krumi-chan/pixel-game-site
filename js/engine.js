/* Eternal Realms engine: map drawing, animated liquids, collision, camera, input, particles and sprites.
   Classic script. Shares top-level names with js/game.js and js/ui.js, so never declare a name twice.
   v2 world: the map is grown by world/surfaces.js (WG) from world/terrain.js and painted here into cached 256 px chunks near
   the camera, from the tile art in assets/tiles/ (FORMAT.md) or code placeholders while that art is missing. */
const TS = 32, MW = WG.S, MH = WG.S, KS = 8192 / 1254; // KS: the v1 map's source-px scale, kept only so older code still loads
const $ = s => document.querySelector(s);
const cv = $("#cv"), cx = cv.getContext("2d");
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (a, b, c, d) => Math.hypot(c - a, d - b);
let Z = 1, VW = 0, VH = 0, T = 0;

function resize() {
  cv.width = innerWidth; cv.height = innerHeight;
  Z = clamp(Math.round(innerHeight / 860 * 2) / 2, .5, 3);
  if (innerWidth < 700) Z = Math.max(.5, Z - .5);
  VW = Math.ceil(cv.width / Z); VH = Math.ceil(cv.height / Z);
  cx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize); resize();

/* ---------- Terrain grid (WG.TG: 512 x 512 tile codes for projectiles; regions) ---------- */
const TN = WG.N, TG = WG.TG;
const tileAt = (tx, ty) => tx < 0 || ty < 0 || tx >= TN || ty >= TN ? "#" : TG[ty][tx];
const regAt = (x, y) => WG.regAt(x, y);
const REGION = {
  h: { n: "Aurelia", sub: "The last safe city of the realm", music: "hub", lv: "Safe haven" },
  g: { n: "Whisperleaf Meadows", sub: "Thornback Boars, Storm Stag, Mushroom King, Honk Lord", music: "grassland", lv: "Level 1 to 5" },
  d: { n: "Sunscar Dunes", sub: "Scarabs, Sandworm, Glass Widow, Sand Pharaoh", music: "desert", lv: "Level 6 to 10" },
  v: { n: "Ashfall Volcano", sub: "Cinder Golem, Ashknight, Forgemaster, Inferno Dragon", music: "volcano", lv: "Level 11 to 15" },
  s: { n: "Frostpeak Highlands", sub: "Frost Yeti, Frost Wraith, Pale Hierophant, 2011 Keys", music: "snow", lv: "Level 16 to 20" }
};
// Static colliders: {x, y, w, h} in world px. Push into RECTS (buildings, waystones); props' feet come from WG.SOLIDS.
// Both are looked up through 256 px bins, rebuilt when RECTS grows.
const RECTS = [], RBIN = new Map(), RB = 256;
let rbinN = -1;
function binRect(r) { for (let j = Math.floor(r.y / RB); j <= Math.floor((r.y + r.h) / RB); j++) for (let i = Math.floor(r.x / RB); i <= Math.floor((r.x + r.w) / RB); i++) { const k = j * 1000 + i; let a = RBIN.get(k); if (!a) RBIN.set(k, a = []); a.push(r) } }
function rbinSync() { if (rbinN === RECTS.length) return; RBIN.clear(); for (const r of WG.SOLIDS) binRect(r); for (const r of RECTS) binRect(r); rbinN = RECTS.length }

/* ---------- Collision: blocked or not, from the generator (same function the map is painted with) ---------- */
// Kept names: surfAt (0 walkable, 255 blocked), SPAWN, stepOk, boxHits, walkable, sameGround, moveEnt, levelAt.
const GK = 4, SPAWN = { x: WG.SPAWN.x, y: WG.SPAWN.y };
const surfAt = (x, y) => WG.blockedAt(x, y) ? 255 : 0;
const levelAt = (x, y) => WG.blockedAt(x, y) ? null : 0;
// The feet box is centred on x with its bottom edge at y. Probes run round its edge, never more than one GK apart.
function probes(hw, hh) {
  const k = `${hw},${hh}`; if (probes[k]) return probes[k];
  const nx = Math.max(1, Math.ceil(2 * hw / GK)), ny = Math.max(1, Math.ceil(hh / GK)), o = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) if (i === 0 || i === nx || j === 0 || j === ny) o.push([-hw + 2 * hw * i / nx, -hh * j / ny]);
  return probes[k] = o;
}
// A probe may step onto open ground, or anywhere if it already stands inside a wall (so nothing gets stuck).
function stepOk(x0, y0, x1, y1, hw, hh) {
  for (const [ox, oy] of probes(hw, hh)) if (WG.blockedAt(x1 + ox, y1 + oy) && !WG.blockedAt(x0 + ox, y0 + oy)) return false;
  return true;
}
function rectHit(x, y, hw, hh) {
  rbinSync();
  for (let j = Math.floor((y - hh) / RB); j <= Math.floor(y / RB); j++) for (let i = Math.floor((x - hw) / RB); i <= Math.floor((x + hw) / RB); i++) {
    const a = RBIN.get(j * 1000 + i); if (a) for (const r of a) if (x + hw > r.x && x - hw < r.x + r.w && y > r.y && y - hh < r.y + r.h) return true;
  }
  return false;
}
// True if a feet box standing at (x, y) touches anything blocked. Jumps never cross cliffs, water or lava.
function boxHits(x, y, hw, hh) {
  for (const [ox, oy] of probes(hw, hh)) if (WG.blockedAt(x + ox, y + oy)) return true;
  return rectHit(x, y, hw, hh);
}
const walkable = (x, y) => !boxHits(x, y, 6, 4);
// Teleports (backstab, ultimate cuts, leaps) land only on open ground of the same province they left from.
const sameGround = (x0, y0, x1, y1, hw = 10, hh = 8) => !boxHits(x1, y1, hw, hh) && regAt(x0, y0) === regAt(x1, y1);
// Moves an entity {x, y, hw, hh} with axis separation and steps no longer than GK. Returns true if it bumped something.
function moveEnt(e, dx, dy) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / GK)); let bump = false;
  for (let i = 0; i < n; i++) {
    const nx = e.x + dx / n; if (stepOk(e.x, e.y, nx, e.y, e.hw, e.hh) && !rectHit(nx, e.y, e.hw, e.hh)) e.x = nx; else bump = true;
    const ny = e.y + dy / n; if (stepOk(e.x, e.y, e.x, ny, e.hw, e.hh) && !rectHit(e.x, ny, e.hw, e.hh)) e.y = ny; else bump = true;
  }
  e.x = clamp(e.x, 16, MW - 16); e.y = clamp(e.y, 16, MH - 16);
  return bump;
}
// Lava and water tiles by the shore near the camera ([tx, ty]); js/ui.js picks from these for steam and ripples.
// Refilled from the visible chunks; one far-away entry keeps them non-empty.
const LAVA_EDGE = [[-99, -99]], WATER_EDGE = [[-99, -99]];

/* ---------- Ground art: textures (Uint32 ABGR, 32 x 32) per area and role ---------- */
const AREA = { h: "city", g: "meadows", d: "dunes", v: "volcano", s: "frost" }, AREAS = ["city", "meadows", "dunes", "volcano", "frost"];
const hexU = h => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0 };
const shadeU = (c, k) => { const r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255; return (255 << 24 | Math.min(255, b * k) << 16 | Math.min(255, g * k) << 8 | Math.min(255, r * k)) >>> 0 };
// Placeholder ramps (dark to light), Eldest Souls mood: dark, desaturated, hue-shifted.
const PAL = {
  meadows: { floor: ["#1c2b22", "#24382a", "#2f4631", "#3d5638", "#51683f"], floor2: ["#18241f", "#1f2f27", "#283c2e", "#344a35", "#8d6e9a", "#b89a5e"], path: ["#2a2420", "#3a3028", "#4b3e31", "#5e4e3c"], rock: ["#262a2c", "#31373a", "#3e4745", "#4d5850", "#3b4a36"], woods: ["#0f1a16", "#16241d", "#1e3125", "#2a402f", "#37503a"], cliff: ["#121417", "#1b1e22", "#252a2e", "#31373a", "#3e4547"], trunks: ["#0d0c0c", "#191513", "#261e19", "#33281f", "#1e3125"], water: ["#0f1824", "#14202f", "#1b2a3b", "#24364a", "#5d7d8f"] },
  dunes: { floor: ["#4a3a2e", "#56443a", "#634f40", "#725b48", "#826852"], floor2: ["#3e3128", "#4a3a2e", "#574436", "#655040"], path: ["#3a2f27", "#463930", "#53443a", "#605043"], rock: ["#4a3229", "#583c30", "#674839", "#775444"], woods: ["#2a2016", "#352a1e", "#423526"], cliff: ["#22171a", "#2f2022", "#3e2b29", "#4e3731", "#5e443a"], trunks: ["#1a120e", "#261a14", "#33231a"], water: ["#102428", "#163036", "#1d3c42", "#264a4e", "#6a9690"] },
  volcano: { floor: ["#191517", "#211c1e", "#2a2427", "#342d30", "#3f3639"], floor2: ["#121012", "#19161a", "#221e22", "#2b2629", "#8a3418"], path: ["#251c1c", "#302523", "#3c2e2b", "#4a3833"], rock: ["#16141a", "#1e1b23", "#28242e", "#332e3a"], woods: ["#0e0c0c", "#171313", "#211b1a", "#2b2321"], cliff: ["#0a090c", "#121016", "#1a171f", "#24202a", "#2f2a36"], trunks: ["#0a0808", "#141010", "#1e1816", "#2b2321"], lava: ["#4a0f08", "#7a1e0a", "#a8340e", "#d45a18", "#f08a2a", "#ffc25a"], water: ["#4a0f08", "#7a1e0a", "#a8340e", "#d45a18", "#f08a2a"] },
  frost: { floor: ["#59626f", "#66707e", "#747f8e", "#838e9d", "#959fae"], floor2: ["#3f4b5b", "#4a586a", "#566679", "#647589", "#8fa2b6"], path: ["#4a525e", "#555e6b", "#616b79", "#6e7887"], rock: ["#2f3541", "#3a414e", "#47505e", "#57606f"], woods: ["#101a1d", "#162327", "#1e2f33", "#283d40", "#7f8b99"], cliff: ["#141821", "#1c212c", "#262d39", "#323a48", "#404a5a"], trunks: ["#0d0f12", "#161a1f", "#20252b", "#7f8b99"], water: ["#0c131c", "#111b27", "#172433", "#1f2f40", "#8aa0b4"] },
  city: { floor: ["#221f27", "#2b2731", "#35303c", "#403a47", "#4c4554"], floor2: ["#1f2522", "#28302b", "#323c34", "#3d4a3f"], path: ["#2b2731", "#35303c", "#403a47", "#4c4554"], rock: ["#262a2c", "#31373a", "#3e4745"], woods: ["#0f1a16", "#16241d", "#1e3125"], cliff: ["#121417", "#1b1e22", "#252a2e", "#31373a"], trunks: ["#0d0c0c", "#191513", "#261e19"], water: ["#10182a", "#162034", "#1d2a40", "#25344c", "#6e86a6"] }
};
const STYLE = { meadows: { floor: "grass", floor2: "grass2", path: "dirt", rock: "rocktop", woods: "canopy" }, dunes: { floor: "sand", floor2: "ripple", path: "dirt", rock: "strata", woods: "canopy" }, volcano: { floor: "ash", floor2: "basalt", path: "dirt", rock: "rocktop", woods: "canopy" }, frost: { floor: "snow", floor2: "ice", path: "dirt", rock: "rocktop", woods: "canopy" }, city: { floor: "paving", floor2: "paving", path: "paving", rock: "rocktop", woods: "canopy" } };
const BAYER = [0, .5, .75, .25];
// Periodic value noise over a 32 px tile (period p divides 32), so textures tile seamlessly.
function tnoise(x, y, p, s) { const n = 32 / p, gx = x / p, gy = y / p, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => WG.hash(((a % n) + n) % n, ((b % n) + n) % n, s); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v }
function makeTex(style, ramp, seed) {
  const R = ramp.map(hexU), o = new Uint32Array(1024), base = Math.min(4, R.length), r = (n, k) => WG.hash(n, k, seed);
  const lvl = (x, y, lo, hi, amp) => { const n = tnoise(x, y, 16, seed % 7 + 3) * .6 + tnoise(x, y, 8, seed % 5 + 9) * .3 + tnoise(x, y, 4, seed) * .1; const t = clamp((n - .5) * amp + .5 + (BAYER[(y & 1) * 2 + (x & 1)] - .375) * .18, 0, .999); return R[lo + Math.floor(t * (hi - lo + 1))] };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    let c;
    switch (style) {
      case "paving": { const row = y >> 3, bx = ((x + (row & 1) * 8) & 31) >> 4, edge = (y & 7) === 7 || ((x + (row & 1) * 8) & 15) === 15; c = edge ? R[0] : R[1 + Math.floor(WG.hash(bx, row, 4) * 2.99)]; if (!edge && WG.hash(x, y, seed) < .06) c = R[Math.max(0, R.indexOf(c) - 1)]; break }
      case "planks": { const edge = (y & 7) === 7, sh = 1 + Math.floor(WG.hash(0, y >> 3, 5) * 2.99); c = edge ? R[0] : (x === 3 || x === 19) && (y & 7) === 3 ? R[0] : R[sh]; if (!edge && WG.hash(x >> 2, y, seed) < .1) c = R[Math.min(R.length - 1, sh + 1)]; break }
      case "ripple": { const w = (y + Math.floor(tnoise(x, 0, 8, seed + 2) * 6)) % 8; c = w === 0 ? R[3] : w === 1 ? R[0] : lvl(x, y, 1, 2, 1.4); break }
      case "strata": { const band = (y + Math.floor(tnoise(x, 0, 16, seed) * 4)) >> 2; c = R[[1, 2, 2, 3, 1, 2, 3, 2][band & 7]]; if (WG.hash(x, y, seed) < .05) c = R[0]; break }
      case "canopy": { const n = tnoise(x, y, 8, seed) * .7 + tnoise(x, y, 4, seed + 1) * .3, hl = tnoise(x + 1, y + 1, 8, seed) * .7 + tnoise(x + 1, y + 1, 4, seed + 1) * .3; c = R[clamp(Math.floor(n * 4.4 - (hl - n) * 30), 0, Math.min(4, R.length - 1))]; break }
      case "water": c = lvl(x, y, 0, 2, 1.6); if ((y + Math.floor(tnoise(x, 0, 16, seed) * 8)) % 11 === 0 && tnoise(x, y, 8, seed + 3) > .55) c = R[3]; break;
      case "lava": { const n = tnoise(x, y, 8, seed) * .7 + tnoise(x, y, 4, seed + 1) * .3; c = R[clamp(Math.floor(n * 7.5 - 1.2), 0, R.length - 1)]; break }
      case "cave": c = lvl(x, y, 0, 2, 1.2); break;
      default: c = lvl(x, y, 0, base - 1, style === "sand" || style === "snow" ? 1.2 : 2);
    }
    o[y * 32 + x] = c;
  }
  // details away from the tile edge, so variants stay seamless
  const dot = (x, y, c) => { if (x >= 1 && x < 31 && y >= 1 && y < 31) o[y * 32 + x] = c };
  for (let n = 0; n < 14; n++) {
    const x = 2 + Math.floor(r(n, 1) * 28), y = 3 + Math.floor(r(n, 2) * 26), k = r(n, 3);
    if (style === "grass") { dot(x, y, R[4]); dot(x, y - 1, R[3]); if (k < .5) dot(x + 1, y - 1, R[4]); dot(x, y + 1, R[0]) }
    else if (style === "grass2") { if (n < 3) { const fc = R[4 + (n & 1)] || R[3]; dot(x, y, fc); dot(x - 1, y, fc); dot(x + 1, y, fc); dot(x, y - 1, fc); dot(x, y + 1, R[0]) } else if (k < .5) { dot(x, y, R[3]); dot(x, y - 1, R[2]) } }
    else if (style === "dirt") { if (k < .4) { dot(x, y, R[3]); dot(x + 1, y, R[2]); dot(x, y + 1, R[0]) } }
    else if (style === "snow" || style === "sand") { if (k < .3) dot(x, y, R[4]); else if (k < .4) dot(x, y, R[1]) }
    else if (style === "ice") { if (k < .5) for (let s = 0; s < 4; s++) dot(x + s, y - s, R[4] || R[3]) }
    else if (style === "ash") { if (k < .3) dot(x, y, R[4]); else if (k < .34) dot(x, y, hexU("#7a2e16")) }
    else if (style === "basalt") { if (n < 6) for (let s = 0; s < 5; s++) dot(x + s, y + (s >> 1), n === 0 && s === 2 ? (R[4] || R[3]) : R[0]) }
    else if (style === "rocktop") { if (k < .35) { dot(x, y, R[0]); dot(x + 1, y, R[0]) } else if (k < .55 && R[4]) { dot(x, y, R[4]); dot(x + 1, y, R[4]); dot(x, y + 1, R[4]) } else if (k < .7) dot(x, y, R[3]) }
  }
  return o;
}
// Cliff and wood faces: 32 wide, h tall. Row 0 is the rim under the top surface, the last row meets the ground.
function makeFace(style, ramp, h, seed) {
  const R = ramp.map(hexU), o = new Uint32Array(32 * h);
  for (let x = 0; x < 32; x++) {
    const col = WG.hash(x >> 2, 0, seed), tr = style === "trunks" && ((x + Math.floor(WG.hash(0, 1, seed) * 8)) % 11 < 4);
    for (let y = 0; y < h; y++) {
      const t = y / h; let c;
      if (style === "trunks") { c = tr ? R[1 + ((x + y * 0) % 11 === 0 ? 0 : 1)] : R[0]; if (tr && WG.hash(x, y >> 2, seed) < .2) c = R[3] || R[2]; if (y < 8 + (WG.hash(x, 7, seed) * 6 | 0)) c = R[R.length > 4 ? 4 : 2]; if (y < 3 && R.length > 4) c = R[3] }
      else { const k = clamp(Math.floor((1 - t) * 2.2 + col * 1.6 + (BAYER[(y & 1) * 2 + (x & 1)] - .4) * .5), 0, R.length - 2); c = R[k]; if ((x & 3) === 0 && WG.hash(x, y >> 3, seed) < .7) c = R[Math.max(0, k - 1)]; if (WG.hash(x >> 1, y, seed + 1) < .03) c = R[0]; if (y === 0) c = R[R.length - 1]; if (y === 1) c = R[R.length - 2] }
      if (y >= h - 4) c = shadeU(c, .6 + (h - y) * .06);
      o[y * 32 + x] = c;
    }
  }
  return o;
}
// TEX[area][role] = [variants]; FACE[area][role] = {h, v: [variants]}; LIQ[area][liquid] = {frames, ms}
const TEX = {}, FACE = {}, LIQ = {}, MISC = {};
for (const a of AREAS) {
  TEX[a] = {}; FACE[a] = {}; LIQ[a] = {}; const P = PAL[a];
  for (const role of ["floor", "floor2", "path", "rock", "woods"]) TEX[a][role] = [0, 1, 2, 3].map(v => makeTex(STYLE[a][role], P[role], 101 + v * 17 + role.length * 3));
  FACE[a].cliff = { h: 64, v: [0, 1, 2].map(v => makeFace("cliff", P.cliff, 64, 201 + v)) };
  FACE[a].woods = { h: 48, v: [0, 1].map(v => makeFace("trunks", P.trunks, 48, 301 + v)) };
  TEX[a].water = [makeTex("water", P.water, 401)]; if (P.lava) TEX[a].lava = [makeTex("lava", P.lava, 501)];
}
TEX.volcano.water = TEX.volcano.lava; // the volcano has no water: any stray water there reads as lava
for (const a of AREAS) if (!TEX[a].lava) TEX[a].lava = TEX.volcano.lava;
MISC.bridge = [makeTex("planks", ["#170f0a", "#2e2015", "#3d2b1c", "#4d3824", "#5e4630"], 601)];
MISC.cave = [makeTex("cave", ["#0b0a0d", "#121015", "#19161d"], 602)];
const FOAM = { water: { city: hexU("#5f7896"), meadows: hexU("#557587"), dunes: hexU("#62908a"), frost: hexU("#7f95aa"), volcano: hexU("#ffd27a") }, lava: hexU("#ffd27a") };

/* ---------- Chunks: 256 x 256 px canvases painted on demand near the camera ---------- */
const CH = 256, CHN = MW / CH, CHUNKS = new Map(), CH_MAX = innerWidth * innerHeight < 900000 ? 100 : 150;
const K = WG.K, ROLE = ["floor", "floor2", "path", "floor", null, null];
let chunkUse = 0, chunkNeed = 0; // chunkNeed: the view plus its prefetch ring, so the cache never evicts what it is about to draw
// Props binned by chunk (anchor), for drawing (tall) and baking (flat).
const PBIN = new Map(); for (const p of WG.PROPS) { const k = Math.floor(p.y / CH) * CHN + Math.floor(p.x / CH); let a = PBIN.get(k); if (!a) PBIN.set(k, a = []); a.push(p) }
function renderChunk(ci, cj) {
  const X0 = ci * CH, Y0 = cj * CH, B = 2, BW = CH / B, EXT = 34, W = BW + 2, rows = BW + 2 + EXT;
  // kinds per 2 px block, with a one-block margin and EXT extra rows below (for cliff faces that start below this chunk)
  const kb = new Uint8Array(W * rows);
  for (let r = 0; r < rows; r++) { const y = Y0 + (r - 1) * B; for (let c = 0; c < W; c++) kb[r * W + c] = WG.kindAt(X0 + (c - 1) * B, y) }
  // for blocked blocks: rows to the first walkable block below (0xffff = none in range)
  const dn = new Uint16Array(W * rows);
  for (let c = 0; c < W; c++) { let w = 0xffff; for (let r = rows - 1; r >= 0; r--) { const k = kb[r * W + c]; if (k < 16) w = r; dn[r * W + c] = w === 0xffff ? 0xffff : w - r } }
  const img = new ImageData(CH, CH), px = new Uint32Array(img.data.buffer);
  let wmask = null, lmask = null;
  const N = WG.N, CELLR = WG.REG;
  for (let r = 1; r <= BW; r++) {
    const by = Y0 + (r - 1) * B, cj2 = by >> 5;
    for (let c = 1; c <= BW; c++) {
      const bx = X0 + (c - 1) * B, k = kb[r * W + c], ci2 = bx >> 5, area = AREAS[CELLR[cj2 * N + ci2]], vr = (WG.hash(ci2, cj2, 77) * 4) | 0;
      const up = kb[(r - 1) * W + c], dw = kb[(r + 1) * W + c], lf = kb[r * W + c - 1], rt = kb[r * W + c + 1];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const x = bx + dx, y = by + dy, tx = x & 31, ty = y & 31; let col;
        if (k < 16) {
          const t = k === K.BRIDGE ? MISC.bridge[0] : k === K.CAVE ? MISC.cave[0] : TEX[area][ROLE[k]][vr];
          col = t[ty * 32 + tx];
          // 1 px dark rim where this ground meets a lower-priority ground or a wall
          if ((dy === 0 && up !== k && (up >= 16 || WPRI_E[up] < WPRI_E[k])) || (dy === 1 && dw !== k && dw < 16 && WPRI_E[dw] < WPRI_E[k]) || (dx === 0 && lf !== k && (lf >= 16 || WPRI_E[lf] < WPRI_E[k])) || (dx === 1 && rt !== k && (rt >= 16 || WPRI_E[rt] < WPRI_E[k]))) col = shadeU(col, k === K.BRIDGE ? .55 : .78);
          // soft contact shadow at the foot of a wall (the wall is above)
          else if (up >= 16 && up !== K.WATER && up !== K.LAVA) col = shadeU(col, .7);
        } else if (k === K.WATER || k === K.LAVA) {
          const liq = k === K.LAVA ? "lava" : "water", t = TEX[area][liq][0];
          col = t[ty * 32 + tx];
          const shore = (dy === 0 && up < 16) || (dy === 1 && dw < 16) || (dx === 0 && lf < 16) || (dx === 1 && rt < 16);
          if (shore) col = k === K.LAVA ? FOAM.lava : FOAM.water[area];
          else if (up < 16 && dy === 1 && k === K.WATER) col = shadeU(col, .7); // the bank's shadow on the water
          const lava = !(k === K.WATER && area !== "volcano");
          if (!lava) { if (!wmask) wmask = new Uint32Array(CH * CH); wmask[(y - Y0) * CH + x - X0] = 0xffffffff }
          else { if (!lmask) lmask = new Uint32Array(CH * CH); lmask[(y - Y0) * CH + x - X0] = 0xffffffff }
          if (shore) (lava ? chunkEdges.l : chunkEdges.w).add((y >> 5) * TN + (x >> 5));
        } else {
          // rock or woods: a face strip on the south side, the top surface above it
          const fc = FACE[area][k === K.WOODS ? "woods" : "cliff"], d = dn[r * W + c], dd = d === 0xffff ? 99999 : d * 2 - dy;
          if (dd <= fc.h) col = fc.v[(WG.hash(x >> 5, 3, 9) * fc.v.length) | 0][(fc.h - dd) * 32 + tx];
          else {
            col = TEX[area][k === K.WOODS ? "woods" : "rock"][vr][ty * 32 + tx];
            if ((dy === 0 && up < 16) || (dx === 0 && lf < 16) || (dx === 1 && rt < 16)) col = shadeU(col, .45); // dark rim on the top's outline
            else if ((dy === 1 && up < 16) || (dx === 1 && lf < 16) || (dx === 0 && rt < 16)) col = shadeU(col, 1.35);
            else if (dd === fc.h + 1 || dd === fc.h + 2) col = shadeU(col, 1.3); // lit lip over the face
          }
        }
        px[(y - Y0) * CH + x - X0] = col;
      }
    }
  }
  const cvs = document.createElement("canvas"); cvs.width = cvs.height = CH; const g = cvs.getContext("2d"); g.putImageData(img, 0, 0);
  // flat props of this chunk and its neighbours that reach into it
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const list = PBIN.get((cj + b) * CHN + ci + a); if (list) for (const p of list) if (p.flat) drawPropOn(g, p, -X0, -Y0) }
  const mk = m => { if (!m) return null; const c = document.createElement("canvas"); c.width = c.height = CH; c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(m.buffer), CH, CH), 0, 0); return c };
  return { cv: cvs, water: mk(wmask), lava: mk(lmask), used: 0, ci, cj };
}
const WPRI_E = [0, 2, 4, 1, 5, 3]; // same priority as world/surfaces.js
let chunkEdges = { l: new Set(), w: new Set() };
function getChunk(ci, cj) {
  const key = cj * CHN + ci; let ch = CHUNKS.get(key);
  if (!ch) { chunkEdges = { l: new Set(), w: new Set() }; ch = renderChunk(ci, cj); const cell = k => [k % TN, Math.floor(k / TN)]; ch.edgesL = [...chunkEdges.l].map(cell); ch.edgesW = [...chunkEdges.w].map(cell); ch.used = ++chunkUse; CHUNKS.set(key, ch); if (CHUNKS.size > Math.max(CH_MAX, chunkNeed)) { let old = null; for (const c of CHUNKS.values()) if (!old || c.used < old.used) old = c; CHUNKS.delete(old.cj * CHN + old.ci) } }
  ch.used = ++chunkUse; return ch;
}
// Repaints every chunk (after tile art arrives).
function flushChunks() { CHUNKS.clear() }
let VIS = [];
function drawMap(cx0, cy0, vw, vh) {
  cx.imageSmoothingEnabled = false;
  const c0 = Math.max(0, Math.floor(cx0 / CH)), c1 = Math.min(CHN - 1, Math.floor((cx0 + vw) / CH)), r0 = Math.max(0, Math.floor(cy0 / CH)), r1 = Math.min(CHN - 1, Math.floor((cy0 + vh) / CH));
  // Snap chunk edges to whole screen pixels so no seam shows at fractional zoom.
  const m = cx.getTransform(), X = v => Math.round(m.a * v + m.e), Y = v => Math.round(m.d * v + m.f);
  VIS = []; chunkNeed = (c1 - c0 + 3) * (r1 - r0 + 3) + 4;
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const ch = getChunk(c, r), x = X(c * CH), y = Y(r * CH); cx.drawImage(ch.cv, x, y, X(c * CH + CH) - x, Y(r * CH + CH) - y); VIS.push(ch) }
  cx.restore();
  // paint one chunk of the ring round the view ahead of time, at most one per 60 ms so slow phones never paint on back-to-back frames
  if (performance.now() - (drawMap.pt || 0) > 60) {
    let done = false;
    for (let r = r0 - 1; r <= r1 + 1 && !done; r++) for (let c = c0 - 1; c <= c1 + 1; c++) { if (c < 0 || r < 0 || c >= CHN || r >= CHN || CHUNKS.has(r * CHN + c)) continue; getChunk(c, r); drawMap.pt = performance.now(); done = true; break }
  }
  if (T - (drawMap.et || 0) > .5) { drawMap.et = T; LAVA_EDGE.length = WATER_EDGE.length = 0; for (const ch of VIS) { for (const e of ch.edgesL) LAVA_EDGE.push(e); for (const e of ch.edgesW) WATER_EDGE.push(e) } if (!LAVA_EDGE.length) LAVA_EDGE.push([-99, -99]); if (!WATER_EDGE.length) WATER_EDGE.push([-99, -99]) }
}

/* ---------- Animated water and lava: one masked pass per visible chunk that holds liquid ---------- */
function makePattern(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); return c }
const PAT = {
  ripple: makePattern(128, g => { for (let i = 0; i < 22; i++) { const x = Math.floor(Math.random() * 128), y = Math.floor(Math.random() * 128), w = 4 + Math.floor(Math.random() * 6); g.fillStyle = i % 3 ? "rgba(170,205,225,.45)" : "rgba(220,240,250,.6)"; g.fillRect(x, y, w, 1); g.fillRect(x + 1, y - 1, w - 2, 1) } }),
  magma: makePattern(160, g => { for (let i = 0; i < 26; i++) { const x = Math.floor(Math.random() * 160), y = Math.floor(Math.random() * 160), r = 1 + Math.floor(Math.random() * 3); g.fillStyle = i % 4 ? "rgba(255,180,80,.55)" : "rgba(255,236,170,.8)"; g.fillRect(x - r * 2, y - r, r * 4, r * 2); g.fillRect(x - r, y - r * 2, r * 2, r * 4) } })
};
const LTMP = document.createElement("canvas"), lg = LTMP.getContext("2d"); LTMP.width = LTMP.height = CH;
function liquidPass(mask, pat, x0, y0, ox, oy, alpha, op) {
  lg.globalCompositeOperation = "copy"; lg.drawImage(mask, 0, 0);
  lg.globalCompositeOperation = "source-in"; const p = lg.createPattern(pat, "repeat"); p.setTransform(new DOMMatrix().translate(Math.round(ox - x0), Math.round(oy - y0))); lg.fillStyle = p; lg.fillRect(0, 0, CH, CH);
  cx.globalAlpha = alpha; cx.globalCompositeOperation = op; cx.drawImage(LTMP, x0, y0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over";
}
function drawLiquids(cx0, cy0, vw, vh, t) {
  if (typeof lowFx === "function" && lowFx()) return;
  for (const ch of VIS) {
    const x0 = ch.ci * CH, y0 = ch.cj * CH;
    if (ch.water) liquidPass(ch.water, PAT.ripple, x0, y0, Math.round(t * 7), Math.round(t * 4), .55 + .2 * Math.sin(t * 1.7), "source-over");
    if (ch.lava) liquidPass(ch.lava, PAT.magma, x0, y0, Math.round(t * 9), Math.round(t * 5), .6 + .25 * Math.sin(t * 2.3), "lighter");
  }
}
function drawFalls() { } // no painted falls in the v2 map

/* ---------- Props: placeholder art painted in code; tile art from assets/tiles/props-<area>.json replaces it ---------- */
const PROPIMG = {};
function pimg(w, h, ax, ay, draw, frames) {
  const c = document.createElement("canvas"); c.width = w * (frames || 1); c.height = h; const g = c.getContext("2d");
  for (let f = 0; f < (frames || 1); f++) { g.save(); g.translate(f * w, 0); draw(g, f); g.restore() }
  return { im: c, x: 0, y: 0, w, h, ax, ay, frames: frames || 1, ms: 120 };
}
// Pixel shapes: shaded ellipse (light from the top left) with a dark outline.
function pblob(g, cx0, cy0, rx, ry, ramp, seed) {
  for (let y = Math.floor(cy0 - ry); y <= cy0 + ry; y++) for (let x = Math.floor(cx0 - rx); x <= cx0 + rx; x++) {
    const nx = (x + .5 - cx0) / rx, ny = (y + .5 - cy0) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
    const edge = d > .78, l = clamp(.55 - nx * .35 - ny * .45 + (WG.hash(x, y, seed || 1) - .5) * .25, 0, .999);
    g.fillStyle = edge && (nx > -.3 || ny > -.3) ? ramp[0] : ramp[Math.min(ramp.length - 1, 1 + Math.floor(l * (ramp.length - 1)))]; g.fillRect(x, y, 1, 1);
  }
}
function prect(g, x, y, w, h, ramp) { g.fillStyle = ramp[0]; g.fillRect(x, y, w, h); g.fillStyle = ramp[1]; g.fillRect(x + 1, y + 1, w - 2, h - 2); if (ramp[2]) { g.fillStyle = ramp[2]; g.fillRect(x + 1, y + 1, Math.max(1, (w - 2) >> 2), h - 2) } }
function ptri(g, cx0, top, w, h, ramp) { for (let y = 0; y < h; y++) { const hw = Math.round(w / 2 * (y + 1) / h); for (let x = -hw; x <= hw; x++) { g.fillStyle = Math.abs(x) >= hw - 1 || y === h - 1 ? ramp[0] : x < -hw / 3 ? ramp[3] || ramp[2] : x < hw / 3 ? ramp[2] : ramp[1]; g.fillRect(cx0 + x, top + y, 1, 1) } } }
const RAMP = {
  bark: ["#120e0c", "#2a1e17", "#3d2c20", "#4f3a2a"], leaf: ["#0e1712", "#1a2a1e", "#243a28", "#324d33", "#46653f"], birch: ["#1a1a1c", "#8a8780", "#b4b0a6", "#cfcac0"], stone: ["#16161a", "#2e2f35", "#45474e", "#5d6068", "#767a82"],
  sand: ["#2a1d17", "#5e4434", "#7a5a44", "#94704f"], cactus: ["#0f1a12", "#244028", "#2f5532", "#3d6b3c"], char: ["#080707", "#161212", "#241d1b", "#332926"], basalt: ["#08080b", "#16151c", "#24222c", "#33303d"],
  ember: ["#4a0f08", "#a8340e", "#f08a2a", "#ffd27a"], ice: ["#1c2634", "#4a6a8a", "#7fa6c8", "#bfe0f4", "#eaf6ff"], pine: ["#0b1416", "#132226", "#1b3134", "#26413f"], snow: ["#4d5866", "#7f8b99", "#a6b0bd", "#cbd3dc"],
  cloth: ["#1a1012", "#4a2a2a", "#6a3a32", "#86503c"], metal: ["#101216", "#2a3038", "#48505c", "#6e7886", "#a6b0bc"], bone: ["#3a3530", "#8a8274", "#b4ab98", "#d6ccb6"], red: ["#2a0c0c", "#7a1a1a", "#c8402a", "#ff8a5a"]
};
const PAINT = {
  "tree-oak": () => pimg(88, 120, 44, 116, g => { prect(g, 38, 70, 12, 46, RAMP.bark); pblob(g, 44, 52, 38, 30, RAMP.leaf, 3); pblob(g, 30, 38, 22, 18, RAMP.leaf, 4); pblob(g, 58, 34, 24, 20, RAMP.leaf, 5); pblob(g, 44, 24, 20, 16, RAMP.leaf, 6) }),
  "tree-birch": () => pimg(64, 112, 32, 108, g => { prect(g, 28, 54, 8, 54, RAMP.birch); g.fillStyle = "#1a1a1c"; for (let y = 60; y < 104; y += 9) g.fillRect(29 + (y % 3), y, 4, 1); pblob(g, 32, 40, 26, 28, ["#121a10", "#2a3a1e", "#3d5228", "#566e33", "#7a8a40"], 7) }),
  "tree-dead": () => pimg(64, 100, 32, 96, g => { prect(g, 28, 40, 8, 56, RAMP.bark); g.fillStyle = RAMP.bark[1]; for (const [x, y, w, h] of [[14, 30, 16, 4], [36, 24, 18, 4], [12, 20, 4, 12], [50, 12, 4, 14], [26, 10, 4, 32]]) g.fillRect(x, y, w, h) }),
  bush: () => pimg(48, 36, 24, 34, g => { pblob(g, 24, 22, 22, 13, RAMP.leaf, 8); pblob(g, 16, 16, 10, 8, RAMP.leaf, 9) }),
  stump: () => pimg(36, 28, 18, 26, g => { prect(g, 6, 8, 24, 18, RAMP.bark); pblob(g, 18, 9, 12, 5, ["#2a1e17", "#5e4630", "#7a5e40"], 2) }),
  log: () => pimg(64, 24, 32, 22, g => { prect(g, 4, 6, 56, 14, RAMP.bark); pblob(g, 58, 13, 5, 7, ["#2a1e17", "#5e4630", "#7a5e40"], 2) }),
  "rock-s": () => pimg(28, 20, 14, 18, g => pblob(g, 14, 11, 12, 8, RAMP.stone, 11)),
  "rock-m": () => pimg(44, 32, 22, 30, g => pblob(g, 22, 17, 20, 14, RAMP.stone, 12)),
  "rock-l": () => pimg(80, 56, 40, 52, g => { pblob(g, 40, 30, 37, 24, RAMP.stone, 13); pblob(g, 26, 20, 16, 12, RAMP.stone, 14) }),
  "ruin-pillar": () => pimg(40, 100, 20, 96, g => { prect(g, 8, 12, 24, 84, RAMP.stone); prect(g, 4, 4, 32, 10, RAMP.stone); g.fillStyle = RAMP.stone[0]; g.fillRect(14, 40, 2, 16); g.fillRect(16, 54, 6, 2) }),
  "ruin-wall": () => pimg(120, 70, 60, 66, g => { prect(g, 4, 20, 112, 46, RAMP.stone); prect(g, 4, 6, 40, 16, RAMP.stone); prect(g, 70, 12, 30, 10, RAMP.stone) }),
  campfire: () => pimg(40, 52, 20, 48, (g, f) => { prect(g, 6, 40, 28, 6, RAMP.bark); prect(g, 12, 36, 16, 6, RAMP.bark); const h = 16 + [0, 4, 2, 5][f]; ptri(g, 20, 40 - h, 16, h, ["#a8340e", "#f08a2a", "#ffd27a", "#fff2c0"]) }, 4),
  tent: () => pimg(96, 72, 48, 68, g => { ptri(g, 48, 6, 90, 62, RAMP.cloth); g.fillStyle = "#0a0608"; g.fillRect(42, 40, 12, 28) }),
  palisade: () => pimg(72, 60, 36, 56, g => { for (let x = 2; x < 70; x += 10) { prect(g, x, 12, 9, 44, RAMP.bark); ptri(g, x + 4, 2, 8, 11, RAMP.bark) } }),
  banner: () => pimg(32, 96, 8, 92, g => { prect(g, 6, 4, 4, 90, RAMP.bark); prect(g, 10, 8, 18, 34, RAMP.red); g.fillStyle = "#ffd27a"; g.fillRect(17, 20, 4, 4) }),
  crate: () => pimg(32, 32, 16, 30, g => { prect(g, 2, 6, 28, 24, RAMP.bark); g.fillStyle = RAMP.bark[0]; g.fillRect(2, 17, 28, 2); g.fillRect(15, 6, 2, 24) }),
  "lantern-post": () => pimg(24, 80, 12, 76, g => { prect(g, 10, 14, 4, 62, RAMP.metal); prect(g, 5, 4, 14, 12, RAMP.metal); g.fillStyle = "#ffd27a"; g.fillRect(8, 7, 8, 7); g.fillStyle = "#fff2c0"; g.fillRect(10, 9, 3, 3) }),
  "cave-mouth": () => pimg(128, 96, 64, 92, g => { pblob(g, 64, 60, 62, 40, RAMP.basalt, 17); g.fillStyle = "#050406"; g.beginPath(); g.ellipse(64, 70, 38, 30, 0, Math.PI, 0); g.fill(); g.fillRect(26, 70, 76, 22) }),
  cactus: () => pimg(40, 64, 20, 62, g => { prect(g, 15, 10, 10, 52, RAMP.cactus); prect(g, 5, 26, 8, 6, RAMP.cactus); prect(g, 5, 16, 6, 14, RAMP.cactus); prect(g, 27, 32, 8, 6, RAMP.cactus); prect(g, 29, 22, 6, 14, RAMP.cactus) }),
  "cactus-tall": () => pimg(48, 96, 24, 94, g => { prect(g, 18, 8, 12, 86, RAMP.cactus); prect(g, 6, 40, 10, 8, RAMP.cactus); prect(g, 6, 24, 8, 22, RAMP.cactus); prect(g, 32, 50, 10, 8, RAMP.cactus); prect(g, 34, 34, 8, 22, RAMP.cactus) }),
  palm: () => pimg(80, 120, 40, 116, g => { for (let y = 40; y < 116; y++) prect(g, 36 + Math.round(Math.sin(y / 18) * 4), y, 8, 2, RAMP.bark); for (const [a, b] of [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, -1]]) pblob(g, 40 + a * 20, 34 + b * 8, 22, 7, RAMP.cactus, 21 + a) }),
  "dead-shrub": () => pimg(40, 28, 20, 26, g => { g.fillStyle = RAMP.sand[1]; for (const [x, y, w, h] of [[19, 8, 2, 18], [10, 12, 10, 2], [20, 6, 10, 2], [8, 6, 2, 8], [29, 2, 2, 6], [14, 16, 2, 10], [24, 14, 2, 12]]) g.fillRect(x, y, w, h) }),
  "sandstone-pillar": () => pimg(44, 110, 22, 106, g => { prect(g, 8, 10, 28, 96, RAMP.sand); g.fillStyle = RAMP.sand[0]; for (let y = 22; y < 104; y += 14) g.fillRect(9, y, 26, 1); prect(g, 4, 4, 36, 8, RAMP.sand) }),
  "tree-charred": () => pimg(64, 104, 32, 100, g => { prect(g, 27, 36, 10, 64, RAMP.char); g.fillStyle = RAMP.char[2]; for (const [x, y, w, h] of [[12, 30, 16, 4], [36, 22, 20, 4], [10, 16, 4, 16], [52, 8, 4, 16], [28, 6, 4, 32]]) g.fillRect(x, y, w, h); g.fillStyle = "#a8340e"; g.fillRect(30, 70, 2, 4); g.fillRect(33, 52, 2, 3) }),
  "basalt-column": () => pimg(44, 96, 22, 92, g => { prect(g, 6, 20, 14, 72, RAMP.basalt); prect(g, 18, 8, 14, 84, RAMP.basalt); prect(g, 30, 30, 10, 62, RAMP.basalt) }),
  "lava-rock": () => pimg(48, 36, 24, 34, g => { pblob(g, 24, 20, 22, 15, RAMP.basalt, 31); g.fillStyle = "#d45a18"; g.fillRect(14, 20, 8, 1); g.fillRect(21, 21, 1, 5); g.fillRect(28, 15, 6, 1) }),
  vent: () => pimg(48, 32, 24, 30, g => { pblob(g, 24, 20, 22, 11, RAMP.basalt, 32); g.fillStyle = "#4a0f08"; g.beginPath(); g.ellipse(24, 18, 10, 4, 0, 0, 7); g.fill(); g.fillStyle = "#f08a2a"; g.fillRect(20, 17, 8, 2) }),
  "crystal-red": () => pimg(40, 56, 20, 54, g => { ptri(g, 20, 4, 14, 50, RAMP.red); ptri(g, 10, 22, 10, 32, RAMP.red); ptri(g, 30, 18, 10, 36, RAMP.red) }),
  pine: () => pimg(64, 120, 32, 116, g => { prect(g, 28, 96, 8, 20, RAMP.bark); for (let i = 0; i < 4; i++) ptri(g, 32, 6 + i * 22, 30 + i * 9, 34, RAMP.pine) }),
  "pine-snow": () => pimg(64, 120, 32, 116, g => { prect(g, 28, 96, 8, 20, RAMP.bark); for (let i = 0; i < 4; i++) { ptri(g, 32, 6 + i * 22, 30 + i * 9, 34, RAMP.pine); ptri(g, 32, 6 + i * 22, 16 + i * 5, 10, RAMP.snow) } }),
  "ice-crystal": () => pimg(44, 64, 22, 62, g => { ptri(g, 22, 2, 16, 60, RAMP.ice); ptri(g, 10, 24, 12, 38, RAMP.ice); ptri(g, 34, 20, 12, 42, RAMP.ice) }),
  "snow-rock": () => pimg(48, 36, 24, 34, g => { pblob(g, 24, 20, 22, 15, RAMP.stone, 41); pblob(g, 22, 12, 16, 6, RAMP.snow, 42) }),
  well: () => pimg(56, 64, 28, 60, g => { pblob(g, 28, 46, 26, 14, RAMP.stone, 51); g.fillStyle = "#0a0c12"; g.beginPath(); g.ellipse(28, 44, 16, 7, 0, 0, 7); g.fill(); prect(g, 6, 8, 4, 40, RAMP.bark); prect(g, 46, 8, 4, 40, RAMP.bark); prect(g, 4, 4, 48, 6, RAMP.bark) }),
  lamp: () => pimg(24, 88, 12, 84, g => { prect(g, 10, 16, 4, 68, RAMP.metal); prect(g, 4, 2, 16, 16, RAMP.metal); g.fillStyle = "#ffd27a"; g.fillRect(7, 5, 10, 10); g.fillStyle = "#fff2c0"; g.fillRect(9, 7, 4, 4) }),
  bench: () => pimg(52, 28, 26, 26, g => { prect(g, 2, 8, 48, 8, RAMP.bark); prect(g, 6, 16, 4, 10, RAMP.bark); prect(g, 42, 16, 4, 10, RAMP.bark) }),
  planter: () => pimg(52, 44, 26, 42, g => { prect(g, 2, 22, 48, 20, RAMP.stone); pblob(g, 26, 18, 22, 12, RAMP.leaf, 52); g.fillStyle = "#8d6e9a"; g.fillRect(18, 14, 2, 2); g.fillRect(32, 18, 2, 2) }),
  statue: () => pimg(64, 140, 32, 136, g => { prect(g, 8, 108, 48, 28, RAMP.stone); prect(g, 22, 44, 20, 64, RAMP.stone); pblob(g, 32, 34, 11, 12, RAMP.stone, 53); prect(g, 12, 56, 10, 30, RAMP.stone); prect(g, 42, 40, 8, 40, RAMP.stone); g.fillStyle = "#5ff5e0"; g.fillRect(30, 32, 4, 2) }),
  "landmark-colossus": () => pimg(300, 220, 150, 214, g => { pblob(g, 150, 150, 130, 62, RAMP.stone, 61); pblob(g, 70, 110, 48, 44, RAMP.stone, 62); g.fillStyle = "#0a0a0e"; g.fillRect(52, 100, 10, 6); g.fillRect(78, 100, 10, 6); g.fillStyle = "#5ff5e0"; g.fillRect(54, 101, 4, 3); prect(g, 200, 70, 30, 90, RAMP.stone); pblob(g, 215, 64, 22, 14, RAMP.stone, 63); pblob(g, 150, 180, 120, 20, RAMP.leaf, 64) }),
  "landmark-greattree": () => pimg(280, 340, 140, 334, g => { prect(g, 116, 180, 48, 154, RAMP.bark); prect(g, 96, 300, 88, 34, RAMP.bark); pblob(g, 140, 140, 130, 100, RAMP.leaf, 71); pblob(g, 80, 110, 70, 60, RAMP.leaf, 72); pblob(g, 200, 100, 70, 60, RAMP.leaf, 73); pblob(g, 140, 70, 80, 56, RAMP.leaf, 74); g.fillStyle = "#c8f0a0"; for (let i = 0; i < 9; i++) g.fillRect(60 + i * 20, 120 + (i % 3) * 30, 2, 2) }),
  "landmark-ribcage": () => pimg(360, 220, 180, 214, g => { for (let i = 0; i < 7; i++) { const x = 40 + i * 46, h = 150 - Math.abs(i - 3) * 22; prect(g, x, 214 - h, 12, h, RAMP.bone); prect(g, x - 8, 214 - h, 28, 10, RAMP.bone) } prect(g, 20, 60, 320, 14, RAMP.bone); pblob(g, 340, 80, 26, 22, RAMP.bone, 81) }),
  "landmark-obelisk": () => pimg(120, 320, 60, 314, g => { prect(g, 20, 280, 80, 34, RAMP.sand); for (let y = 30; y < 282; y++) { const w = Math.round(22 + (y - 30) / 252 * 14); prect(g, 60 - w, y, w * 2, 1, RAMP.sand) } ptri(g, 60, 6, 44, 26, RAMP.sand); g.fillStyle = "#5ff5e0"; for (let y = 60; y < 260; y += 26) g.fillRect(56, y, 8, 4) }),
  "landmark-spire": () => pimg(200, 380, 100, 374, g => { ptri(g, 100, 10, 120, 364, RAMP.basalt); ptri(g, 56, 140, 70, 234, RAMP.basalt); ptri(g, 146, 100, 70, 274, RAMP.basalt); g.fillStyle = "#f08a2a"; for (let y = 120; y < 360; y += 30) g.fillRect(96 + (y % 7), y, 3, 12) }),
  "landmark-forge-ruin": () => pimg(320, 240, 160, 234, g => { prect(g, 20, 80, 70, 154, RAMP.basalt); prect(g, 230, 40, 70, 194, RAMP.basalt); prect(g, 90, 160, 140, 74, RAMP.basalt); prect(g, 130, 130, 60, 30, RAMP.metal); g.fillStyle = "#f08a2a"; g.fillRect(110, 190, 100, 8); g.fillStyle = "#ffd27a"; g.fillRect(140, 192, 40, 4) }),
  "landmark-titan": () => pimg(300, 340, 150, 334, g => { pblob(g, 150, 230, 110, 100, RAMP.ice, 91); pblob(g, 150, 110, 60, 56, RAMP.ice, 92); prect(g, 50, 170, 40, 120, RAMP.ice); prect(g, 210, 150, 40, 140, RAMP.ice); g.fillStyle = "#1c2634"; g.fillRect(126, 100, 14, 8); g.fillRect(160, 100, 14, 8); g.fillStyle = "#c58bff"; g.fillRect(130, 102, 6, 4) }),
  spaceship: () => pimg(420, 260, 210, 254, g => { pblob(g, 210, 150, 190, 70, RAMP.metal, 99); pblob(g, 210, 120, 90, 40, RAMP.metal, 98); ptri(g, 60, 140, 70, 100, RAMP.metal); ptri(g, 360, 140, 70, 100, RAMP.metal); g.fillStyle = "#5ae0ff"; for (let i = 0; i < 6; i++) g.fillRect(140 + i * 26, 120, 12, 6); g.fillStyle = "#ff5a4a"; g.fillRect(206, 84, 8, 8); pblob(g, 210, 220, 180, 26, RAMP.snow, 97) }),
  bones: () => pimg(32, 20, 16, 18, g => { g.fillStyle = RAMP.bone[2]; g.fillRect(4, 10, 18, 2); g.fillRect(14, 6, 2, 10); g.fillRect(20, 12, 8, 2); pblob(g, 8, 8, 4, 3, RAMP.bone, 2) }),
  pebbles: () => pimg(24, 12, 12, 10, g => { g.fillStyle = "#00000055"; g.fillRect(4, 8, 4, 1); g.fillRect(13, 6, 3, 1); g.fillStyle = "#8a8f96aa"; g.fillRect(4, 7, 3, 1); g.fillRect(13, 5, 3, 1); g.fillRect(19, 8, 2, 1) }),
  flowers: () => pimg(24, 16, 12, 14, g => { for (const [x, y, c] of [[4, 6, "#8d6e9a"], [12, 3, "#b89a5e"], [18, 8, "#8d6e9a"], [8, 10, "#c8b8d8"]]) { g.fillStyle = "#1f2f27"; g.fillRect(x, y + 1, 1, 3); g.fillStyle = c; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3) } }),
  "grass-tuft": () => pimg(20, 14, 10, 12, g => { g.fillStyle = "#3d5638"; for (const [x, h] of [[5, 6], [8, 9], [11, 7], [14, 5]]) g.fillRect(x, 12 - h, 1, h); g.fillStyle = "#51683f"; g.fillRect(8, 3, 1, 2) }),
  mushrooms: () => pimg(20, 14, 10, 12, g => { for (const [x, y] of [[5, 8], [12, 6]]) { g.fillStyle = "#c8b8a8"; g.fillRect(x, y, 1, 4); g.fillStyle = "#8a3a4a"; g.fillRect(x - 2, y - 2, 5, 2) } }),
  pottery: () => pimg(28, 20, 14, 18, g => { pblob(g, 9, 12, 6, 6, RAMP.cloth, 3); pblob(g, 19, 14, 5, 4, RAMP.cloth, 4); g.fillStyle = RAMP.cloth[0]; g.fillRect(22, 16, 4, 2) }),
  "dune-grass": () => pimg(20, 14, 10, 12, g => { g.fillStyle = "#6e6a40"; for (const [x, h] of [[5, 5], [8, 8], [11, 6], [14, 4]]) g.fillRect(x, 12 - h, 1, h) }),
  "ash-tuft": () => pimg(20, 12, 10, 10, g => { g.fillStyle = "#3f3639"; for (const [x, h] of [[6, 4], [9, 6], [12, 3]]) g.fillRect(x, 10 - h, 1, h); g.fillStyle = "#a8340e"; g.fillRect(9, 3, 1, 1) }),
  "frost-grass": () => pimg(20, 14, 10, 12, g => { g.fillStyle = "#3a4a5a"; for (const [x, h] of [[5, 5], [8, 8], [11, 6], [14, 4]]) g.fillRect(x, 12 - h, 1, h); g.fillStyle = "#cbd3dc"; g.fillRect(8, 4, 1, 1); g.fillRect(11, 6, 1, 1) })
};
for (const n in PAINT) { const p = PAINT[n](); if (n === "campfire") p.ms = 110; PROPIMG[n] = p }
function drawPropOn(g, p, ox, oy) {
  const im = PROPIMG[p.p]; if (!im) return;
  const f = im.frames > 1 ? Math.floor(T * 1000 / im.ms + (p.x & 7)) % im.frames : 0;
  g.drawImage(im.im, im.x + f * im.w, im.y, im.w, im.h, Math.round(p.x - im.ax + ox), Math.round(p.y - im.ay + oy), im.w, im.h);
}
// Tall props near the view, as depth-sorted drawables. A prop the hero stands behind turns see-through.
function propDrawables(out, vx, vy, vw, vh) {
  const c0 = Math.max(0, Math.floor((vx - 200) / CH)), c1 = Math.min(CHN - 1, Math.floor((vx + vw + 200) / CH)), r0 = Math.max(0, Math.floor((vy - 40) / CH)), r1 = Math.min(CHN - 1, Math.floor((vy + vh + 400) / CH));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const list = PBIN.get(r * CHN + c); if (!list) continue;
    for (const p of list) {
      if (p.flat) continue; const im = PROPIMG[p.p]; if (!im) continue;
      if (p.x + im.w < vx || p.x - im.w > vx + vw || p.y < vy - 20 || p.y - im.h > vy + vh) continue;
      out.push({ y: p.y, d: () => { const behind = typeof P !== "undefined" && P.y < p.y - 4 && P.y > p.y - im.ay + 10 && Math.abs(P.x - p.x) < im.w * .42; if (behind) cx.globalAlpha = .55; drawPropOn(cx, p, 0, 0); cx.globalAlpha = 1 } });
    }
  }
}

/* ---------- Tile art (assets/tiles/, FORMAT.md): replaces the placeholders area by area ---------- */
const LOAD = { n: 0, total: 1 }; // the map itself is generated; LOAD waits only for the tile manifest
function loadImg(src) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src }) }
function pixelsOf(im) { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); return new Uint32Array(g.getImageData(0, 0, im.width, im.height).data.buffer) }
function cutCell(px, W, col, row, h) { const o = new Uint32Array(32 * (h || 32)); for (let y = 0; y < (h || 32); y++) for (let x = 0; x < 32; x++) o[y * 32 + x] = px[(row * 32 + y) * W + col * 32 + x]; return o }
fetch("assets/tiles/tiles.json").then(r => r.ok ? r.json() : {}).then(async man => {
  for (const a of man.areas || []) try {
    const [j, im] = await Promise.all([fetch(`assets/tiles/${a}.json`).then(r => r.json()), loadImg(`assets/tiles/${a}.png`)]), px = pixelsOf(im), W = im.width;
    for (const role in j.ground || {}) if (j.ground[role].length) TEX[a][role] = j.ground[role].map(([c, r]) => cutCell(px, W, c, r));
    for (const role in j.face || {}) { const f = j.face[role]; FACE[a][role] = { h: f.h || 64, v: f.cells.map(([c, r]) => cutCell(px, W, c, r, f.h || 64)) } }
    for (const l in j.anim || {}) if (j.anim[l].cells.length) TEX[a][l] = [cutCell(px, W, ...j.anim[l].cells[0])];
  } catch (e) { console.warn("tiles: " + a + " not loaded", e) }
  for (const a of man.props || []) try {
    const [j, im] = await Promise.all([fetch(`assets/tiles/props-${a}.json`).then(r => r.json()), loadImg(`assets/tiles/props-${a}.png`)]);
    for (const n in j) { const d = j[n]; if (!PROPIMG[n] || PROPIMG[n].art === undefined) PROPIMG[n] = { im, x: d.x, y: d.y, w: d.w, h: d.h, ax: d.ax, ay: d.ay, frames: d.frames || 1, ms: d.ms || 120, art: a } }
  } catch (e) { console.warn("props: " + a + " not loaded", e) }
  flushChunks();
}).catch(() => { }).finally(() => LOAD.n++);

/* ---------- Minimap: one pixel per 32 px cell (512 x 512) ---------- */
const WORLDMINI = document.createElement("canvas"); WORLDMINI.width = WORLDMINI.height = WG.N;
{
  const g = WORLDMINI.getContext("2d"), img = g.createImageData(WG.N, WG.N), px = new Uint32Array(img.data.buffer);
  const col = {}; for (const a of AREAS) col[a] = { [K.FLOOR]: TEX[a].floor[0][300], [K.FLOOR2]: TEX[a].floor2[0][300], [K.PATH]: shadeU(TEX[a].path[0][300], 1.5), [K.PLAZA]: TEX[a].floor[0][300], [K.BRIDGE]: MISC.bridge[0][100], [K.CAVE]: MISC.cave[0][0], [K.ROCK]: shadeU(TEX[a].rock[0][300], .7), [K.WOODS]: TEX[a].woods[0][300], [K.WATER]: TEX[a].water[0][300], [K.LAVA]: hexU("#c4501a") };
  for (let k = 0; k < WG.N * WG.N; k++) px[k] = col[AREAS[WG.REG[k]]][WG.CELL[k]];
  g.putImageData(img, 0, 0);
}
// Old minimap code reads MAPT (8 x 8 images of the map): give it 64 slices of WORLDMINI.
const MAPT = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const s = document.createElement("canvas"); s.width = s.height = 64; s.getContext("2d").drawImage(WORLDMINI, c * 64, r * 64, 64, 64, 0, 0, 64, 64); s.complete = true; MAPT.push(s) }

/* ---------- Particles and screen effects ---------- */
let PARTS = [];
// p: x, y, vx, vy, life, size, col, g (gravity), drag, kind (sq, spark, ring, smoke, txt, slash, glow), add (additive)
function part(p) { p.t = 0; p.max = p.life; p.kind = p.kind || "sq"; PARTS.push(p); if (PARTS.length > 1400) PARTS.splice(0, 200); return p }
function smoke(x, y, col, a) { part({ x, y, vx: rand(-8, 8), vy: rand(-30, -14), life: rand(1.2, 2.2), size: rand(10, 18), col, kind: "smoke", a: a || .3, grow: 14 }) }
function burst(x, y, n, cols, sp, life, size, g) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rand(sp * .3, sp); part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(life * .5, life), size: size || pick([2, 4]), col: pick(cols), g: g || 0, drag: 3 }) } }
function sparks(x, y, n, cols, sp, ang, spread) { for (let i = 0; i < n; i++) { const a = (ang ?? Math.random() * 6.283) + rand(-(spread ?? 3.2), spread ?? 3.2), v = rand(sp * .4, sp); part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.15, .35), size: 3, col: pick(cols), kind: "spark", drag: 6, add: 1 }) } }
function ring(x, y, r0, r1, col, life, w) { part({ x, y, life, size: w || 4, col, kind: "ring", r0, r1 }) }
function glow(x, y, r, col, life) { part({ x, y, life, size: r, col, kind: "glow", add: 1 }) }
function popText(x, y, s, col, big) { part({ x, y, vx: rand(-20, 20), vy: -90, life: big ? 1.1 : .8, size: big ? 22 : 15, col, kind: "txt", s, g: 160 }) }
function slashFx(x, y, ang, r, arc, col, life, w) { if (FX.slash && FX.slash(x, y, ang, r, arc, col)) return; part({ x, y, life, size: w || 10, col, kind: "slash", ang, r, arc, add: 1 }) }
function updParts(dt) {
  if (FX.update) FX.update(dt); // sprite-sheet effects (js/fx.js)
  PARTS = PARTS.filter(p => {
    p.t += dt; if (p.t >= p.max) return false;
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k }
    p.vy = (p.vy || 0) + (p.g || 0) * dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
    if (p.grow) p.size += p.grow * dt;
    return true;
  });
}
function drawParts(front) {
  if (!front && FX.draw) FX.draw(false); // sprite-sheet effects over the characters (js/fx.js)
  for (const p of PARTS) {
    const k = p.t / p.max, a = 1 - k;
    if (!!p.front !== front) continue;
    cx.globalCompositeOperation = p.add ? "lighter" : "source-over";
    switch (p.kind) {
      case "sq": cx.globalAlpha = Math.min(1, a * 1.6); cx.fillStyle = p.col; { const s = Math.max(2, Math.round(p.size * (1 - k * .5) / 2) * 2); cx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s) } break;
      case "spark": cx.globalAlpha = a; cx.strokeStyle = p.col; cx.lineWidth = p.size; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); cx.stroke(); break;
      case "ring": cx.globalAlpha = a; cx.strokeStyle = p.col; cx.lineWidth = Math.max(1, p.size * a); cx.beginPath(); cx.ellipse(p.x, p.y, lerp(p.r0, p.r1, 1 - (1 - k) ** 3), lerp(p.r0, p.r1, 1 - (1 - k) ** 3) * (p.flat || .55), 0, 0, 6.283); cx.stroke(); break;
      case "smoke": cx.globalAlpha = (p.a || .3) * a; cx.fillStyle = p.col; { const s = Math.round(p.size / 4) * 4; cx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); cx.fillRect(Math.round(p.x - s / 2 - 4), Math.round(p.y - s / 4), s + 8, s / 2) } break;
      case "glow": { cx.globalAlpha = a * .8; const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, p.col); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2) } break;
      case "slash": {
        cx.globalAlpha = Math.min(1, a * 1.5); const e = 1 - (1 - Math.min(1, k * 2.5)) ** 2;
        const a0 = p.ang - p.arc / 2, a1 = a0 + p.arc * e;
        cx.fillStyle = p.col; cx.beginPath(); cx.arc(p.x, p.y, p.r, a0, a1); cx.arc(p.x, p.y, p.r - p.size * a, a1, a0, true); cx.fill();
        cx.fillStyle = "rgba(255,255,255,.9)"; cx.beginPath(); cx.arc(p.x, p.y, p.r, a0 + p.arc * e * .35, a1); cx.arc(p.x, p.y, p.r - p.size * .3 * a, a1, a0 + p.arc * e * .35, true); cx.fill();
      } break;
      case "txt": cx.globalAlpha = Math.min(1, a * 2); cx.font = `bold ${p.size}px "Pixelify Sans",monospace`; cx.textAlign = "center"; cx.lineWidth = 4; cx.strokeStyle = "#241a3d"; cx.strokeText(p.s, p.x, p.y); cx.fillStyle = p.col; cx.fillText(p.s, p.x, p.y); break;
    }
  }
  cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over";
}
const FX = { trauma: 0, stop: 0, slow: 0, slowK: 1, flash: 0, flashCol: "#fff", zoom: 0 };
const shake = t => FX.trauma = Math.min(1, FX.trauma + t);
const hitstop = t => FX.stop = Math.max(FX.stop, t);
const slowmo = (t, k) => { FX.slow = Math.max(FX.slow, t); FX.slowK = k };
const flash = (a, col) => { FX.flash = Math.max(FX.flash, Math.min(a, FX.flashMax ?? .3)); FX.flashCol = col || "#fff" }; // flashMax: peak cap (js/game.js lowers it for reduced effects)

/* ---------- Camera ---------- */
const CAM = { x: SPAWN.x, y: SPAWN.y, ox: 0, oy: 0 };
function camUpdate(dt, tx, ty, lookX, lookY) {
  const k = 1 - Math.exp(-8 * dt);
  CAM.x = lerp(CAM.x, tx + lookX, k); CAM.y = lerp(CAM.y, ty + lookY, k);
  const s = FX.trauma * FX.trauma * 14; CAM.ox = (Math.random() * 2 - 1) * s; CAM.oy = (Math.random() * 2 - 1) * s;
  FX.trauma = Math.max(0, FX.trauma - dt * 1.6);
}
function camView() {
  const vw = VW, vh = VH;
  const x = Math.round(clamp(CAM.x - vw / 2, 0, MW - vw) + CAM.ox), y = Math.round(clamp(CAM.y - vh / 2, 0, MH - vh) + CAM.oy);
  return [x, y, vw, vh];
}

/* ---------- Input (keyboard by physical key, mouse, touch) ---------- */
const BIND = {
  up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"],
  attack: ["KeyJ"], parry: ["KeyK"], dash: ["ShiftLeft", "ShiftRight", "KeyL"], jump: ["Space"], skill: ["KeyE"], ult: ["KeyQ"], fire: ["KeyR"],
  interact: ["KeyF"], hp: ["Digit1"], mp: ["Digit2"], elixir: ["Digit3"], map: ["KeyM"], bag: ["Tab", "KeyI"], pause: ["Escape", "KeyP"]
};
const KEYS = {}, PRESS = {}, MOUSE = { x: 0, y: 0, l: 0, r: 0, lp: 0, rp: 0, moved: 0, used: 0 }, TOUCH = { on: false, mx: 0, my: 0 };
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  if (!KEYS[e.code]) PRESS[e.code] = 1; KEYS[e.code] = 1;
  if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", e => { KEYS[e.code] = 0 });
addEventListener("blur", () => { for (const k in KEYS) KEYS[k] = 0; MOUSE.l = MOUSE.r = 0 });
cv.addEventListener("mousemove", e => { MOUSE.x = e.clientX; MOUSE.y = e.clientY; MOUSE.moved = 1 });
cv.addEventListener("mousedown", e => { MOUSE.x = e.clientX; MOUSE.y = e.clientY; MOUSE.used = 1; if (e.button === 0) { MOUSE.l = 1; MOUSE.lp = 1 } if (e.button === 2) { MOUSE.r = 1; MOUSE.rp = 1 } });
addEventListener("mouseup", e => { if (e.button === 0) MOUSE.l = 0; if (e.button === 2) MOUSE.r = 0 });
cv.addEventListener("contextmenu", e => e.preventDefault());
const held = a => BIND[a].some(k => KEYS[k]);
const tapped = a => BIND[a].some(k => PRESS[k]);
function endFrameInput() { for (const k in PRESS) delete PRESS[k]; MOUSE.lp = MOUSE.rp = 0; for (const k in TPRESS) delete TPRESS[k] }
const TPRESS = {}, THELD = {};
const act = a => held(a) || THELD[a], actTap = a => tapped(a) || TPRESS[a];
function keyName(a) { const k = BIND[a][0]; return { ShiftLeft: "Shift", Space: "Space", Escape: "Esc", Tab: "Tab" }[k] || k.replace(/^Key|^Digit/, "") }

/* ---------- Sprites (assets/sprites/sprites.json, made with Codixel) ---------- */
const SPR = {}, SPRS = 2; // sprites draw at 2 world px per sprite pixel, or at "px" from their sprites.json entry (v2 art: 1)
fetch("assets/sprites/sprites.json").then(r => r.ok ? r.json() : {}).then(j => {
  for (const [n, d] of Object.entries(j)) {
    if (!d || !d.file) continue;
    const im = new Image(); im.onload = () => {
      const w = document.createElement("canvas"); w.width = im.width; w.height = im.height; const g = w.getContext("2d");
      g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, w.width, w.height);
      SPR[n] = Object.assign({}, d, { im, white: w });
    }; im.src = d.file;
  }
  if (j.items) SPR._items = j.items;
}).catch(() => { });
// Draws frame of a sprite with its anchor at (x, y). Returns false when the sprite is not loaded, so callers can draw a fallback.
function drawSpr(name, anim, t, x, y, flip, o) {
  const s = SPR[name]; if (!s) return false;
  const a = s.anims[anim] || s.anims.idle || Object.values(s.anims)[0]; if (!a) return false;
  const f = o && o.frame !== undefined ? Math.min(a.frames - 1, o.frame) : Math.floor(t * 1000 / (a.ms || 150)) % a.frames;
  const sc = (o && o.scale || 1) * (s.px || SPRS), sx = (a.col0 || 0) + f, sy = a.row;
  const ax = s.anchor ? s.anchor[0] : s.fw / 2, ay = s.anchor ? s.anchor[1] : s.fh;
  cx.save(); cx.translate(Math.round(x), Math.round(y)); if (flip) cx.scale(-1, 1);
  if (o && o.sq) cx.scale(1 + o.sq, 1 - o.sq);
  if (o && o.alpha !== undefined) cx.globalAlpha = o.alpha;
  cx.drawImage(o && o.white ? s.white : s.im, sx * s.fw, sy * s.fh, s.fw, s.fh, -ax * sc, -ay * sc, s.fw * sc, s.fh * sc);
  cx.restore(); return true;
}
function shadow(x, y, w, a) { cx.fillStyle = `rgba(36,20,60,${a ?? .28})`; cx.beginPath(); cx.ellipse(Math.round(x), Math.round(y), w, w * .38, 0, 0, 6.283); cx.fill() }
const IMG = {};
["blacksmith", "potion-shop", "inn", "stall-1", "stall-2", "fountain", "chest", "chest-open", "signpost"].forEach(n => { IMG[n] = new Image(); IMG[n].src = `assets/hub/${n}.png` });
["title", "items"].forEach(n => { const im = new Image(); im.onload = () => IMG[n] = im; im.src = `assets/sprites/${n}.png` });
