/* Eternal Realms v2 world generator. Grows the whole map from world/terrain.js (LAYOUT) at load time, the same on every device
   (integer hashes and + - * / sqrt only, so every client gets the same walls). Plain script; also runs in node for
   tools/terrain/validate.js. Result: the global WG.
   Cells are 32 x 32 world px (512 x 512). Edges between cells are made per 2 px block by bilinear blending plus noise
   (blockedAt / kindAt), and the drawing (js/engine.js) and the collision use the same functions, so what you see is what blocks. */
const WG = (() => {
  const L = LAYOUT, S = L.size, C = L.cell, N = S / C, CX = L.city.x, CY = L.city.y, SEED = L.seed;
  // Ground kinds. Walkable < 16, blocked >= 16.
  const K = { FLOOR: 0, FLOOR2: 1, PATH: 2, PLAZA: 3, BRIDGE: 4, CAVE: 5, ROCK: 16, WOODS: 17, WATER: 18, LAVA: 19 };
  const REGS = "hgdvs", RI = { h: 0, g: 1, d: 2, v: 3, s: 4 };
  const hash = (i, j, s) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296 };
  function vnoise(x, y, p, s) {
    x /= p; y /= p; const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  const fbm = (x, y, p, s) => (vnoise(x, y, p, s) * 4 + vnoise(x, y, p / 2, s + 11) * 2 + vnoise(x, y, p / 4, s + 23)) / 7;
  const len = (x, y) => Math.sqrt(x * x + y * y);
  const provOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "g" : "v") : (dy < 0 ? "s" : "d");

  const idx = (i, j) => j * N + i, inN = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  const CELL = new Uint8Array(N * N), REG = new Uint8Array(N * N), KEEP = new Uint8Array(N * N);
  // KEEP bits: 1 open land (boss clearings, outposts, passes, landmarks, caves), 2 road shoulder, 4 road surface
  function stampDisk(x, y, r, bit) {
    const i0 = Math.max(0, Math.floor((x - r) / C)), i1 = Math.min(N - 1, Math.floor((x + r) / C)), j0 = Math.max(0, Math.floor((y - r) / C)), j1 = Math.min(N - 1, Math.floor((y + r) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (len((i + .5) * C - x, (j + .5) * C - y) <= r) KEEP[j * N + i] |= bit;
  }
  function stampSeg(ax, ay, bx, by, r, bit) {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r) / C)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, bx) + r) / C));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - r) / C)), j1 = Math.min(N - 1, Math.floor((Math.max(ay, by) + r) / C));
    const dx = bx - ax, dy = by - ay, dd = dx * dx + dy * dy || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + .5) * C, py = (j + .5) * C; let t = ((px - ax) * dx + (py - ay) * dy) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
      // wobble the road a little so it does not look ruled
      const w = r * (.85 + .3 * vnoise(px, py, 300, SEED + 91));
      if (len(px - ax - dx * t, py - ay - dy * t) <= w) KEEP[j * N + i] |= bit;
    }
  }
  for (const rd of L.roads) for (let k = 0; k + 1 < rd.length; k++) { const [a, b] = [rd[k], rd[k + 1]]; stampSeg(a[0], a[1], b[0], b[1], L.roadClear, 2); stampSeg(a[0], a[1], b[0], b[1], L.roadW, 4) }
  for (const id in L.bosses) { const [x, y] = L.bosses[id]; stampDisk(x, y, L.clearing, 1) }
  for (const o of L.outposts) stampDisk(o.x, o.y, 430, 1);
  for (const p of L.passes) stampDisk(p.x, p.y, 260, 1);
  for (const m of L.landmarks) stampDisk(m.x, m.y, 260, 1);

  /* ---------- 1. Cell kinds from noise and the layout ---------- */
  const SQ2 = Math.sqrt(2), DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) * C, y = (j + .5) * C, dx = x - CX, dy = y - CY, r = len(dx, dy), k = j * N + i;
    let kind = K.FLOOR, reg;
    if (r < L.city.r + L.city.moat) {
      reg = "h";
      if (r < L.city.r) kind = fbm(x, y, 420, SEED + 5) > .6 ? K.FLOOR2 : K.PLAZA;
      else if (r < L.city.r + L.city.moat) kind = Math.abs(dx) < L.city.gate / 2 || Math.abs(dy) < L.city.gate / 2 ? K.BRIDGE : K.WATER;
      else kind = -1;
      if (kind >= 0) { CELL[k] = kind; REG[k] = 0; continue }
    }
    reg = provOf(dx, dy); REG[k] = RI[reg];
    const e = Math.min(x, y, S - x, S - y);
    if (e < L.border + 260 * fbm(x, y, 900, SEED + 1)) { CELL[k] = K.ROCK; continue }
    let ridge = false;
    for (const [sx, sy] of DIAG) {
      const along = (dx * sx + dy * sy) / SQ2, perp = Math.abs(dx * sy - dy * sx) / SQ2;
      if (along > L.ridge.r0 && perp < L.ridge.w * (.7 + .7 * fbm(x, y, 700, SEED + 2))) ridge = true;
    }
    if (ridge) for (const p of L.passes) if (len(x - p.x, y - p.y) < L.ridge.gap * (.85 + .4 * vnoise(x, y, 200, SEED + 3))) ridge = false;
    if (ridge) kind = K.ROCK;
    else {
      const nR = fbm(x, y, 760, SEED + 31), nW = fbm(x, y, 1300, SEED + 32), nF = fbm(x, y, 900, SEED + 33), n2 = fbm(x, y, 520, SEED + 34);
      if (reg === "g") kind = nW > .69 ? K.WATER : nF > .62 ? K.WOODS : nR > .71 ? K.ROCK : n2 > .56 ? K.FLOOR2 : K.FLOOR;
      else if (reg === "d") kind = nR > .64 ? K.ROCK : n2 > .5 ? K.FLOOR2 : K.FLOOR;
      else if (reg === "v") { const river = Math.abs(fbm(x, y, 2400, SEED + 35) - .5) < .017; kind = nW > .68 || river ? K.LAVA : nR > .66 ? K.ROCK : nF > .73 ? K.WOODS : n2 > .52 ? K.FLOOR2 : K.FLOOR }
      else kind = nW > .71 ? K.WATER : nF > .6 ? K.WOODS : nR > .68 ? K.ROCK : n2 > .55 ? K.FLOOR2 : K.FLOOR;
    }
    if (reg === "d") { const o = L.outposts.find(o => o.id === "d2"); if (o && len(x - o.x - 380, y - o.y + 60) < 230 + 80 * vnoise(x, y, 120, SEED + 9)) kind = K.WATER } // the oasis pond
    CELL[k] = kind;
  }
  const CORE = new Uint8Array(N * N); // ridge spines and the map rim: always rock, whatever smoothing or roads do
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) * C, y = (j + .5) * C, dx = x - CX, dy = y - CY;
    if (Math.min(x, y, S - x, S - y) < L.border - 40) { CORE[j * N + i] = 1; continue }
    if (len(dx, dy) < L.city.r + L.city.moat) continue;
    for (const [sx, sy] of DIAG) if ((dx * sx + dy * sy) / SQ2 > L.ridge.r0 && Math.abs(dx * sy - dy * sx) / SQ2 < 150 && !L.passes.some(p => len(x - p.x, y - p.y) < L.ridge.gap * .85)) CORE[j * N + i] = 1;
  }
  const blocked = k => CELL[k] >= 16, liquid = c => c === K.WATER || c === K.LAVA;
  /* ---------- 2. Smooth: fill pinholes, drop one-cell spikes ---------- */
  for (let pass = 0; pass < 2; pass++) {
    const next = CELL.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i; if (KEEP[k] || REG[k] === 0) continue;
      let nb = 0, best = -1, cnt = {};
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const c = CELL[k + b * N + a]; if (c >= 16) { nb++; cnt[c] = (cnt[c] || 0) + 1; if (best < 0 || cnt[c] > cnt[best]) best = c } }
      if (CELL[k] >= 16 && nb <= 3) next[k] = K.FLOOR; else if (CELL[k] < 16 && nb >= 6) next[k] = best;
    }
    CELL.set(next);
  }
  /* ---------- 3. Keep-clear: roads, clearings, outposts ---------- */
  for (let k = 0; k < N * N; k++) {
    const m = KEEP[k]; if (!m || REG[k] === 0) continue;
    if (m & 1) CELL[k] = m & 4 ? K.PATH : CELL[k] === K.PATH ? K.PATH : K.FLOOR;
    else if (m & 4) CELL[k] = liquid(CELL[k]) ? K.BRIDGE : K.PATH;
    else if (m & 2 && CELL[k] >= 16 && !liquid(CELL[k])) CELL[k] = K.FLOOR;
  }
  for (let k = 0; k < N * N; k++) if (CORE[k]) CELL[k] = K.ROCK;
  // Bridges need a little land at both ends: no bridge cell touches a non-liquid blocked cell, and its shoulders stay liquid.
  /* ---------- 4. Reach from the city; walkable cells cut off from it become rock ---------- */
  const REACH = new Uint8Array(N * N), si = Math.floor(CX / C), sj = Math.floor((CY + 150) / C);
  function flood() {
    REACH.fill(0);
    const q = [idx(si, sj)]; REACH[q[0]] = 1;
    while (q.length) { const k = q.pop(), i = k % N, j = (k - i) / N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (!inN(ii, jj)) continue; const n = idx(ii, jj); if (!REACH[n] && CELL[n] < 16) { REACH[n] = 1; q.push(n) } } }
    for (let k = 0; k < N * N; k++) if (CELL[k] < 16 && !REACH[k]) CELL[k] = K.ROCK;
  }
  flood();

  /* ---------- 5. Caves: a pocket carved into deep rock, with a short tunnel to open ground ---------- */
  const CAVES = [];
  {
    const order = []; for (let j = 8; j < N - 8; j += 3) for (let i = 8; i < N - 8; i += 3) order.push([hash(i, j, SEED + 61), i, j]);
    order.sort((a, b) => a[0] - b[0]);
    const per = { g: 0, d: 0, v: 0, s: 0 };
    for (const [, i, j] of order) {
      const reg = REGS[REG[idx(i, j)]]; if (reg === "h" || per[reg] >= L.caves) continue;
      let deep = true; for (let b = -5; b <= 5 && deep; b++) for (let a = -5; a <= 5; a++) { const c = CELL[idx(i + a, j + b)]; if (c !== K.ROCK || KEEP[idx(i + a, j + b)] || CORE[idx(i + a, j + b)]) { deep = false; break } }
      if (!deep) continue;
      if (len((i + .5) * C - CX, (j + .5) * C - CY) < 2500 || CAVES.some(c => len(c.i - i, c.j - j) < 60)) continue;
      // nearest open floor to the south or the sides, within 14 cells
      let tgt = null;
      for (let d = 6; d < 15 && !tgt; d++) for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const ii = i + a * d, jj = j + b * d; if (inN(ii, jj) && REACH[idx(ii, jj)] && REGS[REG[idx(ii, jj)]] === reg) { tgt = [ii, jj, a, b]; break } }
      if (!tgt) continue;
      { const [ti, tj, a, b] = tgt; let hit = false; for (let s = 0; s <= Math.abs(ti - i) + Math.abs(tj - j); s++) for (let w = -1; w <= 1; w++) if (CORE[idx(i + a * s + (a ? 0 : w), j + b * s + (b ? 0 : w))]) hit = true; if (hit) continue }
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (a * a + b * b <= 10) { CELL[idx(i + a, j + b)] = K.CAVE; KEEP[idx(i + a, j + b)] |= 1 }
      const [ti, tj, a, b] = tgt;
      for (let s = 0; s <= Math.abs(ti - i) + Math.abs(tj - j); s++) for (let w = -1; w <= 1; w++) { const ii = i + a * s + (a ? 0 : w), jj = j + b * s + (b ? 0 : w); if (inN(ii, jj) && CELL[idx(ii, jj)] >= 16) { CELL[idx(ii, jj)] = K.CAVE; KEEP[idx(ii, jj)] |= 1 } }
      CAVES.push({ i, j, reg, x: (i + .5) * C, y: (j + .5) * C - 20, mx: (i + a * 4 + .5) * C, my: (j + b * 4 + .5) * C, dir: [a, b] });
      per[reg]++;
    }
    flood();
  }
  /* ---------- Pixel level: what is at a world point ---------- */
  const cellB = (i, j) => i < 0 || j < 0 || i >= N || j >= N ? 1 : CELL[j * N + i] >= 16 ? 1 : 0;
  const crispK = c => c === K.BRIDGE || c === K.PLAZA;
  function blockedAt(x, y) {
    if (x < 0 || y < 0 || x >= S || y >= S) return true;
    x = x - x % 2; y = y - y % 2; // 2 px blocks
    const gx = (x + 1) / C - .5, gy = (y + 1) / C - .5, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const a = cellB(i, j), b = cellB(i + 1, j), c = cellB(i, j + 1), d = cellB(i + 1, j + 1);
    if (a === b && a === c && a === d) return a === 1;
    let v = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    const ki = Math.max(0, Math.min(N - 1, i)), kj = Math.max(0, Math.min(N - 1, j)), k2 = Math.min(N - 1, ki + 1), j2 = Math.min(N - 1, kj + 1);
    if (!(crispK(CELL[kj * N + ki]) || crispK(CELL[kj * N + k2]) || crispK(CELL[j2 * N + ki]) || crispK(CELL[j2 * N + k2]))) v += (vnoise(x, y, 22, SEED + 77) - .5) * .7 + (vnoise(x, y, 6, SEED + 78) - .5) * .16;
    return v >= .5;
  }
  const WPRI = [0, 2, 4, 1, 5, 3]; // walkable kind priority (index = kind): floor < plaza < floor2 < cave < path < bridge
  // Kind at a world point (2 px block). Uses blockedAt for the walk/block split, then the 4 nearest cells for which ground.
  function kindAt(x, y) {
    if (x >= 0 && y >= 0 && x < S && y < S) { // fast path: all four nearest cells alike
      const qx = x - x % 2, qy = y - y % 2, i = Math.floor((qx + 1) / C - .5), j = Math.floor((qy + 1) / C - .5);
      if (i >= 0 && j >= 0 && i < N - 1 && j < N - 1) { const k = j * N + i, a = CELL[k]; if (a === CELL[k + 1] && a === CELL[k + N] && a === CELL[k + N + 1]) return a }
    }
    const bl = blockedAt(x, y); x = x - x % 2; y = y - y % 2;
    const gx = (x + 1) / C - .5, gy = (y + 1) / C - .5, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const cs = [[i, j, (1 - fx) * (1 - fy)], [i + 1, j, fx * (1 - fy)], [i, j + 1, (1 - fx) * fy], [i + 1, j + 1, fx * fy]];
    let best = -1, bw = -1;
    if (bl) { for (const [a, b, w] of cs) { if (!cellB(a, b)) continue; const c = a < 0 || b < 0 || a >= N || b >= N ? K.ROCK : CELL[b * N + a]; if (w > bw) { bw = w; best = c } } return best < 0 ? K.ROCK : best }
    // walkable: nearest bridge wins crisply; else priority blend
    const ni = Math.round(gx), nj = Math.round(gy);
    if (ni >= 0 && nj >= 0 && ni < N && nj < N && CELL[nj * N + ni] === K.BRIDGE) return K.BRIDGE;
    const wsum = [0, 0, 0, 0, 0, 0];
    for (const [a, b, w] of cs) { const c = a < 0 || b < 0 || a >= N || b >= N ? 16 : CELL[b * N + a]; wsum[c < 16 ? c : 0] += w }
    const nz = (vnoise(x, y, 14, SEED + 79) - .5) * .5;
    let top = 0; for (let c = 0; c < 6; c++) if (wsum[c] > 0 && WPRI[c] > WPRI[top]) top = c;
    for (let p = 5; p > 0; p--) { const c = WPRI.indexOf(p); if (wsum[c] > 0 && wsum[c] + nz >= .5) return c }
    let m = 0; for (let c = 1; c < 6; c++) if (wsum[c] > wsum[m]) m = c; return m === K.BRIDGE ? K.PATH : m;
  }
  const regAtW = (x, y) => REGS[REG[Math.max(0, Math.min(N - 1, Math.floor(y / C))) * N + Math.max(0, Math.min(N - 1, Math.floor(x / C)))]];

  /* ---------- Props: sizes and solid feet (collision is fixed here, art only fills the look) ---------- */
  // foot [w, h]: solid box centred on the anchor, bottom edge at the anchor. flat: lies on the ground, baked into the map.
  const PDEF = {
    "tree-oak": [22, 10], "tree-birch": [16, 8], "tree-dead": [16, 8], bush: [26, 10], stump: [18, 8], log: [44, 10], "rock-s": [18, 8], "rock-m": [30, 12], "rock-l": [56, 18],
    "ruin-pillar": [26, 12], "ruin-wall": [100, 16], campfire: [24, 10], tent: [64, 26], palisade: [64, 10], banner: [8, 6], crate: [24, 12], "lantern-post": [8, 6],
    cactus: [16, 8], "cactus-tall": [18, 8], palm: [16, 8], "dead-shrub": null, "sandstone-pillar": [30, 12], "tree-charred": [16, 8], "basalt-column": [26, 12], "lava-rock": [30, 12],
    vent: [28, 12], "crystal-red": [20, 8], pine: [18, 8], "pine-snow": [18, 8], "ice-crystal": [22, 10], "snow-rock": [30, 12],
    "landmark-colossus": [210, 56], "landmark-greattree": [64, 24], "landmark-ribcage": [250, 40], "landmark-obelisk": [70, 24], "landmark-spire": [110, 36],
    "landmark-forge-ruin": [220, 56], "landmark-titan": [180, 56], spaceship: [320, 80], well: [44, 18], lamp: [8, 6], bench: [44, 10], planter: [44, 16], statue: [44, 20],
    "cave-mouth": null, bones: "flat", pebbles: "flat", flowers: "flat", "grass-tuft": "flat", mushrooms: "flat", pottery: "flat", "dune-grass": "flat", "ash-tuft": "flat", "frost-grass": "flat"
  };
  const TALL = {
    g: [["tree-oak", 34], ["tree-birch", 18], ["bush", 20], ["rock-m", 8], ["stump", 7], ["tree-dead", 6], ["log", 3], ["rock-l", 4]],
    d: [["cactus", 26], ["cactus-tall", 14], ["dead-shrub", 26], ["rock-m", 14], ["rock-l", 10], ["sandstone-pillar", 5], ["palm", 5]],
    v: [["tree-charred", 30], ["basalt-column", 20], ["lava-rock", 24], ["crystal-red", 10], ["vent", 8], ["rock-l", 8]],
    s: [["pine-snow", 34], ["pine", 24], ["snow-rock", 20], ["ice-crystal", 14], ["rock-m", 6]]
  };
  const FLAT = { g: ["flowers", "grass-tuft", "grass-tuft", "mushrooms", "pebbles"], d: ["dune-grass", "dune-grass", "pebbles", "pottery", "bones"], v: ["ash-tuft", "ash-tuft", "pebbles", "bones"], s: ["frost-grass", "frost-grass", "pebbles", "bones"], h: ["pebbles"] };
  const DENS = { g: .26, d: .11, v: .15, s: .22 };
  const pickW = (list, r) => { let t = 0; for (const [, w] of list) t += w; r *= t; for (const [n, w] of list) { if ((r -= w) < 0) return n } return list[0][0] };
  const PROPS = [], SOLIDS = [];
  const addProp = (p, x, y, o) => { const d = PDEF[p], pr = Object.assign({ p, x: Math.round(x), y: Math.round(y), flat: d === "flat" }, o); PROPS.push(pr); if (Array.isArray(d) && !(o && o.ghost)) SOLIDS.push({ x: pr.x - d[0] / 2, y: pr.y - d[1], w: d[0], h: d[1] }); return pr };
  // A prop may stand here if its foot (plus a margin) is on open ground off the road.
  const footFree = (p, x, y, m = 12) => { const d = PDEF[p], w = (Array.isArray(d) ? d[0] : 24) / 2 + m, h = (Array.isArray(d) ? d[1] : 10) + m; for (let yy = y - h; yy <= y + m; yy += 8) for (let xx = x - w; xx <= x + w; xx += 8) { const i = Math.floor(xx / C), j = Math.floor(yy / C); if (!inN(i, j) || CELL[idx(i, j)] >= 16 || KEEP[idx(i, j)] & 4 || blockedAt(xx, yy)) return false } return true };
  const tryProp = (p, x, y, o) => footFree(p, x, y) ? addProp(p, x, y, o) : null;
  // Outposts: bonfire (heals), tents, fence, banner, lanterns, crates; the bonfire takes the first free spot off the road.
  const FIRES = {};
  for (const o of L.outposts) {
    let f = null; for (const [ox, oy] of [[0, 40], [0, -60], [160, 30], [-160, 30], [0, 170], [120, -120], [-120, -120], [0, -200]]) if (footFree("tent", o.x + ox, o.y + oy, 30)) { f = [o.x + ox, o.y + oy]; break }
    f = f || [o.x, o.y]; FIRES[o.id] = { x: f[0], y: f[1] }; addProp("campfire", f[0], f[1]);
    for (const [p, ox, oy] of [["tent", -150, -70], ["tent", 150, -80], ["banner", -60, -120], ["lantern-post", 90, 80], ["lantern-post", -90, 90], ["palisade", -70, -190], ["palisade", 0, -196], ["palisade", 70, -190], ["crate", 210, 10], ["crate", 236, 26]]) tryProp(p, f[0] + ox, f[1] + oy);
  }
  for (const m of L.landmarks) addProp(m.p, m.x, m.y, { big: 1 });
  for (const c of CAVES) addProp("cave-mouth", c.mx, c.my + 40);
  /* ---------- Camps and roaming packs ---------- */
  const BOSSL = Object.entries(L.bosses).map(([id, [x, y, lv]]) => ({ id, x, y, lv, reg: provOf(x - CX, y - CY) }));
  const CAMPS = [], PACKS = [];
  const openAround = (i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (a * a + b * b > r * r) continue; const ii = i + a, jj = j + b; if (!inN(ii, jj) || CELL[idx(ii, jj)] >= 16 || CELL[idx(ii, jj)] === K.BRIDGE || KEEP[idx(ii, jj)] & 1) return false } return true };
  {
    const order = []; for (let j = 6; j < N - 6; j += 5) for (let i = 6; i < N - 6; i += 5) order.push([hash(i, j, SEED + 71), i, j]);
    order.sort((a, b) => a[0] - b[0]);
    const per = { g: 0, d: 0, v: 0, s: 0 };
    for (const [h, i, j] of order) {
      const reg = REGS[REG[idx(i, j)]]; if (reg === "h" || per[reg] >= L.camps) continue;
      const x = (i + .5) * C, y = (j + .5) * C;
      if (len(x - CX, y - CY) < 2100 || !REACH[idx(i, j)] || !openAround(i, j, 4)) continue;
      if (BOSSL.some(b => len(x - b.x, y - b.y) < 950) || L.outposts.some(o => len(x - o.x, y - o.y) < 800) || L.passes.some(p => len(x - p.x, y - p.y) < 450)) continue;
      if (CAMPS.some(c => len(x - c.x, y - c.y) < 680)) continue;
      let nb = null; for (const b of BOSSL) if (b.reg === reg && (!nb || len(x - b.x, y - b.y) < len(x - nb.x, y - nb.y))) nb = b;
      const n = 3 + Math.floor(hash(i, j, SEED + 72) * 4);
      CAMPS.push({ id: "c" + CAMPS.length, reg, x, y, lv: nb.lv, n, seed: Math.floor(h * 1e9) });
      per[reg]++;
    }
    for (const c of CAMPS) { if (hash(c.x, c.y, SEED + 73) < .55) addProp("campfire", c.x, c.y + 10, { camp: c.id }); else { addProp("bones", c.x - 20, c.y); addProp("rock-s", c.x + 40, c.y - 30) } }
    // packs walk to and fro between two camps of their province that see each other in a straight walkable line
    const lineOk = (a, b) => { const n = Math.ceil(len(b.x - a.x, b.y - a.y) / 16); for (let s = 0; s <= n; s++) { const x = a.x + (b.x - a.x) * s / n, y = a.y + (b.y - a.y) * s / n; for (const [ox, oy] of [[0, 0], [-24, 0], [24, 0], [0, -16]]) if (blockedAt(x + ox, y + oy)) return false } return true };
    for (const reg of "gdvs") {
      const cs = CAMPS.filter(c => c.reg === reg); let made = 0;
      for (let a = 0; a < cs.length && made < L.packs; a++) for (let b = a + 1; b < cs.length && made < L.packs; b++) {
        const A = cs[a], B = cs[b], d = len(A.x - B.x, A.y - B.y);
        if (d < 1100 || d > 2600 || A.pack || B.pack || BOSSL.some(o => { const t = Math.max(0, Math.min(1, ((o.x - A.x) * (B.x - A.x) + (o.y - A.y) * (B.y - A.y)) / (d * d))); return len(A.x + (B.x - A.x) * t - o.x, A.y + (B.y - A.y) * t - o.y) < 900 })) continue;
        if (!lineOk(A, B)) continue;
        A.pack = B.pack = 1; PACKS.push({ id: "p" + PACKS.length, reg, a: [A.x, A.y], b: [B.x, B.y], lv: Math.max(A.lv, B.lv), n: 3 + (made % 2), seed: A.seed ^ B.seed }); made++;
      }
    }
  }
  // Scatter: one tall prop at most per 2 x 2 cells (so solid feet never seal a gap), flat props anywhere.
  {
    const campNear = (x, y) => CAMPS.some(c => Math.abs(c.x - x) < 190 && Math.abs(c.y - y) < 190);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = idx(i, j), c = CELL[k], reg = REGS[REG[k]]; if (c >= 16 || c === K.BRIDGE || c === K.CAVE) continue;
      const h1 = hash(i, j, SEED + 81), x = (i + .5) * C, y = (j + .5) * C;
      if (h1 < .07 && c !== K.PLAZA) addProp(FLAT[reg][Math.floor(hash(i, j, SEED + 82) * FLAT[reg].length)], x + (hash(i, j, SEED + 83) - .5) * 20, y + (hash(i, j, SEED + 84) - .5) * 20);
      if (reg === "h" || KEEP[k] || c === K.PATH || campNear(x, y)) continue;
      // trees in front of a wood's south edge (walk-behind, no feet)
      if (CELL[k - N] === K.WOODS && hash(i, j, SEED + 85) < .45 && TALL[reg]) { addProp(reg === "s" ? "pine-snow" : reg === "v" ? "tree-charred" : "tree-oak", x + (hash(i, j, SEED + 86) - .5) * 16, y - 4, { ghost: 1 }); continue }
      if (i % 2 || j % 2) continue;
      let wall = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (CELL[idx(Math.min(N - 1, Math.max(0, i + a)), Math.min(N - 1, Math.max(0, j + b)))] >= 16) wall++;
      // keep a cell of floor round every solid foot, away from walls, so no foot narrows a gap below 40 px
      if (wall && hash(i, j, SEED + 87) < .5) continue;
      let ok = true; for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) { const n = idx(i + a, j + b); if (CELL[n] >= 16 || KEEP[n] || CELL[n] === K.PATH) { ok = false; break } }
      if (!ok) continue;
      if (hash(i, j, SEED + 88) > DENS[reg] + (wall ? .25 : 0)) continue;
      let p = pickW(TALL[reg], hash(i, j, SEED + 89));
      if (p === "palm" && !(CELL[idx(i, j + 3)] === K.WATER || CELL[idx(i + 3, j)] === K.WATER || CELL[idx(i - 3, j)] === K.WATER)) p = "dead-shrub";
      addProp(p, x + (hash(i, j, SEED + 90) - .5) * 14, y + (hash(i, j, SEED + 91) - .5) * 14);
    }
  }
  /* ---------- Chests: one in every cave, one by every landmark, one in each province's far corners ---------- */
  const CHESTS = [];
  const tierOf = reg => ({ g: 1, d: 2, v: 3, s: 4 })[reg] || 1;
  CAVES.forEach((c, n) => CHESTS.push({ id: "cave" + n, reg: c.reg, x: c.x, y: c.y, tier: tierOf(c.reg) + 1 }));
  L.landmarks.forEach((m, n) => {
    const reg = regAtW(m.x, m.y); if (m.p === "spaceship") return;
    for (let r = 140; r < 400; r += 30) for (let a = 0; a < 8; a++) { const x = m.x + [1, .7, 0, -.7, -1, -.7, 0, .7][a] * r, y = m.y + [0, .7, 1, .7, 0, -.7, -1, -.7][a] * r * .7; if (REACH[idx(Math.floor(x / C), Math.floor(y / C))] && footFree("crate", x, y, 16) && !SOLIDS.some(s => x + 30 > s.x && x - 30 < s.x + s.w && y + 10 > s.y && y - 30 < s.y + s.h)) { CHESTS.push({ id: "lm" + n, reg, x, y, tier: tierOf(reg) }); return } }
  });
  /* ---------- Tile codes for projectiles and region names (old TERR grid, now 512 x 512) ---------- */
  const TG = []; for (let j = 0; j < N; j++) { let s = ""; for (let i = 0; i < N; i++) { const c = CELL[j * N + i]; s += c === K.WATER ? "~" : c === K.LAVA ? "L" : c >= 16 ? "#" : c === K.PLAZA || c === K.BRIDGE ? "=" : "." } TG.push(s) }
  const SPAWN = { x: CX, y: CY + 170 };
  return { L, S, C, N, K, REGS, CELL, REG, KEEP, REACH, hash, vnoise, fbm, blockedAt, kindAt, regAt: regAtW, PDEF, PROPS, SOLIDS, CAMPS, PACKS, CAVES, CHESTS, BOSSL, TG, SPAWN, FIRES };
})();
if (typeof module !== "undefined") module.exports = WG;
