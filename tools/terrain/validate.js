// Checks the v2 world layout headless: node tools/terrain/validate.js [--map out.ppm]
// Runs world/terrain.js + world/surfaces.js exactly as the game does and reports reach, spacing and blocked roads.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..", "..");
const src = ["world/terrain.js", "world/surfaces.js"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
let t = Date.now(); (0, eval)(src + "\n;globalThis.WG = WG;"); const WG = globalThis.WG, L = WG.L, N = WG.N, C = WG.C;
console.log(`generated in ${Date.now() - t} ms`);
let bad = 0; const fail = s => { bad++; console.log("FAIL " + s) };
const reach = (x, y) => WG.REACH[Math.floor(y / C) * N + Math.floor(x / C)] && !WG.blockedAt(x, y);
const solidAt = (x, y) => WG.SOLIDS.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
for (const id in L.bosses) { const [x, y] = L.bosses[id]; if (!reach(x, y)) fail("boss home not reachable: " + id) }
const ids = Object.keys(L.bosses);
for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { const p = L.bosses[ids[a]], q = L.bosses[ids[b]], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 2450) fail(`bosses ${ids[a]} and ${ids[b]} only ${Math.round(d)} px apart`) }
for (const o of L.outposts) if (!reach(o.x, o.y + 120)) fail("outpost not reachable: " + o.id);
for (const p of L.passes) if (!reach(p.x, p.y)) fail("pass blocked: " + p.id);
// every road point walkable (2 px blocks + prop feet) along its centre line
let roadBad = 0;
for (const rd of L.roads) for (let k = 0; k + 1 < rd.length; k++) { const [a, b] = [rd[k], rd[k + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8); for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n; if (WG.blockedAt(x, y) || solidAt(x, y)) { if (roadBad++ < 8) fail(`road blocked at ${Math.round(x)}, ${Math.round(y)}`) } } }
// provinces only touch through the passes: flood each province with the city and passes removed
{
  const R = new Uint8Array(N * N), cut = (i, j) => { const x = (i + .5) * C, y = (j + .5) * C; return WG.REG[j * N + i] === 0 || L.passes.some(p => Math.hypot(x - p.x, y - p.y) < 700) };
  for (const reg of "gdvs") {
    const ri = WG.REGS.indexOf(reg); R.fill(0); let start = -1;
    for (let k = 0; k < N * N && start < 0; k++) if (WG.REG[k] === ri && WG.CELL[k] < 16 && WG.REACH[k]) start = k;
    const q = [start]; R[start] = 1; let leak = 0;
    while (q.length) { const k = q.pop(), i = k % N, j = (k - i) / N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const n = jj * N + ii; if (R[n] || WG.CELL[n] >= 16 || cut(ii, jj)) continue; R[n] = 1; q.push(n); if (WG.REG[n] !== ri && leak++ < 3) console.log("leak", reg, ii * C, jj * C, WG.REGS[WG.REG[n]]) } }
    if (leak) fail(`province ${reg} leaks into another without a pass (${leak} cells)`);
  }
}
const per = {}; for (const c of WG.CAMPS) per[c.reg] = (per[c.reg] || 0) + 1;
console.log("camps", JSON.stringify(per), "packs", WG.PACKS.length, "caves", WG.CAVES.length, "chests", WG.CHESTS.length, "props", WG.PROPS.length, "solid feet", WG.SOLIDS.length);
for (const c of WG.CAMPS) if (!reach(c.x, c.y)) fail("camp not reachable: " + c.id);
for (const c of WG.CHESTS) if (!reach(c.x, c.y)) fail("chest not reachable: " + c.id);
for (const c of WG.CAVES) if (!reach(c.x, c.y)) fail("cave not reachable: " + c.i + "," + c.j);
const cnt = {}; for (const c of WG.CELL) cnt[c] = (cnt[c] || 0) + 1;
console.log("cells by kind", JSON.stringify(cnt), `walkable ${Math.round(100 * WG.REACH.reduce((s, v) => s + v, 0) / (N * N))}%`);
const out = process.argv.indexOf("--map");
if (out > 0) { // 512 x 512 PPM overview: one pixel per cell
  const col = { 0: [70, 90, 60], 1: [55, 70, 50], 2: [130, 110, 80], 3: [90, 85, 100], 4: [150, 120, 80], 5: [40, 35, 40], 16: [30, 30, 36], 17: [20, 40, 28], 18: [30, 60, 100], 19: [200, 70, 20] };
  const tint = [[1, 1, 1], [1, 1.1, .9], [1.4, 1.2, .9], [.7, .6, .6], [1.5, 1.6, 1.8]];
  const buf = Buffer.alloc(N * N * 3); for (let k = 0; k < N * N; k++) { const c = col[WG.CELL[k]], tt = WG.CELL[k] < 16 ? tint[WG.REG[k]] : [1, 1, 1]; for (let m = 0; m < 3; m++) buf[k * 3 + m] = Math.min(255, c[m] * tt[m]) }
  const mark = (x, y, rgb, r = 3) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = Math.floor(x / C) + a, j = Math.floor(y / C) + b; if (i >= 0 && j >= 0 && i < N && j < N) buf.set(rgb, (j * N + i) * 3) } };
  for (const c of WG.CAMPS) mark(c.x, c.y, [255, 60, 60], 2); for (const id in L.bosses) mark(L.bosses[id][0], L.bosses[id][1], [255, 255, 255], 5);
  for (const o of L.outposts) mark(o.x, o.y, [80, 255, 220], 4); for (const c of WG.CHESTS) mark(c.x, c.y, [255, 220, 60], 2);
  fs.writeFileSync(process.argv[out + 1], Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`), buf]));
}
console.log(bad ? `${bad} problem(s)` : "all checks passed"); process.exit(bad ? 1 : 0);
