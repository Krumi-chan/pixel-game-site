/* Eternal Realms engine: map drawing, animated liquids, collision, camera, input, particles and sprites.
   Classic script. Shares top-level names with js/game.js and js/ui.js, so never declare a name twice. */
const TS = 32, MW = 8192, MH = 8192, SRC = 1254, KS = MW / SRC;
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

/* ---------- Terrain grid (world/terrain.js) ---------- */
function unrle(s) { let o = "", n = ""; for (const c of s) { if (c >= "0" && c <= "9") n += c; else { o += c.repeat(n ? +n : 1); n = "" } } return o }
const TG = TERR.rows.map(unrle), RG = TERR.reg.map(r => unrle(r).split(""));
const tileAt = (tx, ty) => tx < 0 || ty < 0 || tx > 255 || ty > 255 ? "#" : TG[ty][tx];
const regAt = (x, y) => RG[clamp(Math.floor(y / TS), 0, 255)][clamp(Math.floor(x / TS), 0, 255)];
const REGION = {
  h: { n: "Aurelia Plaza", sub: "The heart of the realm", music: "hub", lv: "Safe haven" },
  g: { n: "Whisperleaf Meadows", sub: "Home of the Thornback Boars, the Storm Stag and the Mushroom King", music: "grassland", lv: "Danger ★ to ★★★" },
  s: { n: "Frostpeak Highlands", sub: "Lair of the Frost Yeti, the Frost Wraith and the 2011 Keys", music: "snow", lv: "Danger ★★★ to ★★★★★" },
  v: { n: "Ashfall Volcano", sub: "Home of the Cinder Golem, the Forgemaster and the Inferno Dragon", music: "volcano", lv: "Danger ★ to ★★★★" },
  d: { n: "Sunscar Dunes", sub: "Hunting ground of the Scarabs, the Sandworm and the Sand Pharaoh", music: "desert", lv: "Danger ★★ to ★★★★" }
};
// Static colliders (buildings, props): {x, y, w, h} in world px.
const RECTS = [];

/* ---------- Surfaces (world/surfaces.js): the authoritative collision ----------
   One byte per cell of a GN x GN grid over the map (one cell = GK world px): 0 L0 floor, 1 L1 terrace, 2 L2 summit,
   10-17 ramps, 255 blocked (cliff, rail, water, lava, edge). Ramps, spawn and boss clearings stay in 1254 px source
   coordinates (x KS for world px). Port of the map package's runtime/navigation.js:
   the same surface connects, two different floors never do, and a ramp joins only its two levels, at its two ends. */
const GN = NAV.g || SRC, GK = MW / GN;
const SURF = new Uint8Array(GN * GN), SPAWN = { x: NAV.spawn[0] * KS, y: NAV.spawn[1] * KS };
{
  const code = { a: 0, b: 1, c: 2, x: 255 }; for (let k = 0; k < 8; k++) code[String.fromCharCode(107 + k)] = 10 + k;
  let i = 0, n = 0;
  for (let j = 0; j < SURF_RLE.length; j++) { const ch = SURF_RLE.charCodeAt(j); if (ch < 58) { n = n * 10 + ch - 48; continue } const k = n || 1; SURF.fill(code[SURF_RLE[j]], i, i + k); i += k; n = 0 }
}
const RAMPS = {}; for (const r of NAV.ramps) RAMPS[r.surface_id] = r;
const surfAt = (x, y) => { const a = Math.floor(x / GK), b = Math.floor(y / GK); return a < 0 || b < 0 || a >= GN || b >= GN ? 255 : SURF[b * GN + a] };
function rampT(r, x, y) { const dx = r.upper[0] - r.lower[0], dy = r.upper[1] - r.lower[1]; return clamp(((x / KS - r.lower[0]) * dx + (y / KS - r.lower[1]) * dy) / (dx * dx + dy * dy), 0, 1) }
// Height in levels at a world point (ramps blend between their two levels); null if blocked.
function levelAt(x, y) { const s = surfAt(x, y); if (s <= 2) return s; const r = RAMPS[s]; return r ? r.from_level + rampT(r, x, y) * (r.to_level - r.from_level) : null }
// Can one probe point step from surface a at (x, y) to surface b at (qx, qy)? A point already inside a blocked pixel may always leave it.
function edgeOk(a, b, x, y, qx, qy) {
  if (b === 255) return false;
  if (a === b || a === 255) return true;
  const ar = RAMPS[a], br = RAMPS[b]; if (ar && br) return false;
  const r = ar || br; if (!r) return false;
  const flat = ar ? b : a, t = ar ? rampT(r, x, y) : rampT(r, qx, qy);
  return (flat === r.from_level && t <= r.endpoint_tolerance) || (flat === r.to_level && t >= 1 - r.endpoint_tolerance);
}
// The feet box is centred on x with its bottom edge at y. Probes run round its edge, never more than one cell apart.
function probes(hw, hh) {
  const k = `${hw},${hh}`; if (probes[k]) return probes[k];
  const nx = Math.max(1, Math.ceil(2 * hw / GK)), ny = Math.max(1, Math.ceil(hh / GK)), o = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) if (i === 0 || i === nx || j === 0 || j === ny) o.push([-hw + 2 * hw * i / nx, -hh * j / ny]);
  return probes[k] = o;
}
function stepOk(x0, y0, x1, y1, hw, hh) {
  for (const [ox, oy] of probes(hw, hh)) { const ax = x0 + ox, ay = y0 + oy, bx = x1 + ox, by = y1 + oy; if (!edgeOk(surfAt(ax, ay), surfAt(bx, by), ax, ay, bx, by)) return false }
  return true;
}
const rectHit = (x, y, hw, hh) => RECTS.some(r => x + hw > r.x && x - hw < r.x + r.w && y > r.y && y - hh < r.y + r.h);
// True if a feet box standing at (x, y) touches anything blocked. Jumps never cross cliffs, water or lava.
function boxHits(x, y, hw, hh) {
  for (const [ox, oy] of probes(hw, hh)) if (surfAt(x + ox, y + oy) === 255) return true;
  return rectHit(x, y, hw, hh);
}
const walkable = (x, y) => !boxHits(x, y, 6, 4);
// Teleports (backstab, ultimate cuts, leaps) may land only on the same floor and land they left from.
const sameGround = (x0, y0, x1, y1, hw = 10, hh = 8) => !boxHits(x1, y1, hw, hh) && surfAt(x0, y0) === surfAt(x1, y1) && regAt(x0, y0) === regAt(x1, y1);
// Moves an entity {x, y, hw, hh} with axis separation and steps no longer than one cell. Returns true if it bumped something.
function moveEnt(e, dx, dy) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / GK)); let bump = false;
  for (let i = 0; i < n; i++) {
    const nx = e.x + dx / n; if (stepOk(e.x, e.y, nx, e.y, e.hw, e.hh) && !rectHit(nx, e.y, e.hw, e.hh)) e.x = nx; else bump = true;
    const ny = e.y + dy / n; if (stepOk(e.x, e.y, e.x, ny, e.hw, e.hh) && !rectHit(e.x, ny, e.hw, e.hh)) e.y = ny; else bump = true;
  }
  e.x = clamp(e.x, 16, MW - 16); e.y = clamp(e.y, 16, MH - 16);
  return bump;
}
// Lava tiles next to land: steam and bubbles rise from these.
const LAVA_EDGE = [], WATER_EDGE = [];
for (let y = 1; y < 255; y++) for (let x = 1; x < 255; x++) {
  const c = TG[y][x]; if (c !== "L" && c !== "~") continue;
  const n = [TG[y - 1][x], TG[y + 1][x], TG[y][x - 1], TG[y][x + 1]];
  if (n.some(k => k !== c && k !== "#")) (c === "L" ? LAVA_EDGE : WATER_EDGE).push([x, y]);
  else if (c === "L" && (x * 7 + y * 13) % 9 === 0) LAVA_EDGE.push([x, y]);
}

/* ---------- Map image: 8 x 8 sections R1C1..R8C8, each 1024 px drawn 1:1 at x = (col-1)*1024, y = (row-1)*1024, no smoothing ---------- */
const MAPT = [], LOAD = { n: 0, total: 65 };
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const im = new Image(); im.onload = () => LOAD.n++; im.src = `assets/map/R${r + 1}C${c + 1}.png`; MAPT.push(im) }
const LQ = { water: null, lava: null };
{
  const im = new Image();
  im.onload = () => {
    const S = im.width, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, S, S), w = new ImageData(S, S), l = new ImageData(S, S);
    for (let i = 0; i < d.data.length; i += 4) { if (d.data[i + 2] > 128) w.data[i + 3] = 255; if (d.data[i] > 128) l.data[i + 3] = 255 }
    const mk = id => { const k = document.createElement("canvas"); k.width = k.height = S; k.getContext("2d").putImageData(id, 0, 0); return k };
    LQ.water = mk(w); LQ.lava = mk(l); LOAD.n++;
  };
  im.src = "assets/map/liquid.png";
}
function drawMap(cx0, cy0, vw, vh) {
  cx.imageSmoothingEnabled = false;
  const c0 = Math.max(0, Math.floor(cx0 / 1024)), c1 = Math.min(7, Math.floor((cx0 + vw) / 1024)), r0 = Math.max(0, Math.floor(cy0 / 1024)), r1 = Math.min(7, Math.floor((cy0 + vh) / 1024));
  // Snap section edges to whole screen pixels: at fractional zoom/camera the edges were half-covered and the backdrop showed as a 1 px seam.
  const m = cx.getTransform(), X = v => Math.round(m.a * v + m.e), Y = v => Math.round(m.d * v + m.f);
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const im = MAPT[r * 8 + c], x = X(c * 1024), y = Y(r * 1024); if (im.complete && im.naturalWidth) cx.drawImage(im, x, y, X(c * 1024 + 1024) - x, Y(r * 1024 + 1024) - y) }
  cx.restore();
}

/* ---------- Animated water, lava, falls ---------- */
function makePattern(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); return c }
const PAT = {
  ripple: makePattern(192, (g, s) => { for (let i = 0; i < 26; i++) { const x = Math.floor(Math.random() * s / 4) * 4, y = Math.floor(Math.random() * s / 4) * 4, w = 8 + Math.floor(Math.random() * 4) * 4; g.fillStyle = i % 3 ? "rgba(214,240,255,.55)" : "rgba(255,255,255,.75)"; g.fillRect(x, y, w, 3); g.fillRect(x + 4, y - 3, w - 8, 3) } }),
  glint: makePattern(160, (g, s) => { for (let i = 0; i < 18; i++) { const x = Math.floor(Math.random() * s / 4) * 4, y = Math.floor(Math.random() * s / 4) * 4; g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(x, y, 4, 4); if (i % 2) { g.fillRect(x - 4, y + 1, 12, 2) } } }),
  magma: makePattern(224, (g, s) => { for (let i = 0; i < 22; i++) { const x = Math.floor(Math.random() * s / 4) * 4, y = Math.floor(Math.random() * s / 4) * 4, r = 2 + Math.floor(Math.random() * 3); g.fillStyle = i % 4 ? "rgba(255,214,110,.6)" : "rgba(255,246,190,.85)"; g.fillRect(x - r * 2, y - r, r * 4, r * 2); g.fillRect(x - r, y - r * 2, r * 2, r * 4) } }),
  crust: makePattern(256, (g, s) => { for (let i = 0; i < 14; i++) { let x = Math.random() * s, y = Math.random() * s; g.fillStyle = "rgba(120,40,40,.35)"; for (let k = 0; k < 10; k++) { g.fillRect(Math.floor(x / 4) * 4, Math.floor(y / 4) * 4, 8, 4); x += rand(-6, 10); y += rand(-4, 4) } } })
};
const LTMP = document.createElement("canvas"), lg = LTMP.getContext("2d");
function liquidPass(mask, pat, ox, oy, alpha, op, cx0, cy0, vw, vh) {
  lg.globalCompositeOperation = "copy"; lg.imageSmoothingEnabled = false; lg.globalAlpha = 1;
  const ms = mask.width / MW; lg.drawImage(mask, cx0 * ms, cy0 * ms, vw * ms, vh * ms, 0, 0, vw, vh);
  lg.globalCompositeOperation = "source-in";
  if (typeof pat === "string") { lg.fillStyle = pat; lg.fillRect(0, 0, vw, vh) }
  else { const p = lg.createPattern(pat, "repeat"); p.setTransform(new DOMMatrix().translate(Math.round(-cx0 + ox), Math.round(-cy0 + oy))); lg.fillStyle = p; lg.fillRect(0, 0, vw, vh) }
  cx.save(); cx.globalAlpha = alpha; cx.globalCompositeOperation = op; cx.drawImage(LTMP, 0, 0, vw, vh, cx0, cy0, vw, vh); cx.restore();
}
function drawLiquids(cx0, cy0, vw, vh, t) {
  if (!LQ.water) return;
  if (LTMP.width < vw || LTMP.height < vh) { LTMP.width = vw + 64; LTMP.height = vh + 64 }
  const q = v => Math.round(v / 4) * 4;
  liquidPass(LQ.water, `rgba(70,140,200,${.07 + .05 * Math.sin(t * 1.3)})`, 0, 0, 1, "source-over", cx0, cy0, vw, vh);
  liquidPass(LQ.water, PAT.ripple, q(t * 14), q(t * 9), .5 + .2 * Math.sin(t * 2.1), "source-over", cx0, cy0, vw, vh);
  liquidPass(LQ.water, PAT.ripple, q(-t * 9) + 70, q(t * 15) + 40, .35 + .2 * Math.sin(t * 1.7 + 2), "source-over", cx0, cy0, vw, vh);
  liquidPass(LQ.water, PAT.glint, q(t * 6), q(-t * 4), .3 + .3 * Math.max(0, Math.sin(t * 3.3)), "source-over", cx0, cy0, vw, vh);
  liquidPass(LQ.lava, PAT.crust, q(t * 7), q(t * 5), .9, "source-over", cx0, cy0, vw, vh);
  liquidPass(LQ.lava, PAT.magma, q(t * 10), q(t * 6), .55 + .25 * Math.sin(t * 2.4), "lighter", cx0, cy0, vw, vh);
  liquidPass(LQ.lava, PAT.magma, q(-t * 6) + 90, q(t * 11) + 30, .35 + .2 * Math.sin(t * 1.9 + 1), "lighter", cx0, cy0, vw, vh);
  liquidPass(LQ.lava, `rgba(255,120,40,${.1 + .08 * Math.sin(t * 2)})`, 0, 0, 1, "lighter", cx0, cy0, vw, vh);
}
// Falls painted in the map, in source pixels of the 1254 px concept.
const FALLS = [[198, 195, 250, 275, 0], [295, 772, 346, 838, 0], [27, 1095, 80, 1172, 0], [986, 166, 1047, 240, 1], [873, 802, 937, 876, 1], [1109, 1038, 1174, 1116, 1]].map(([a, b, c, d, l]) => ({ x: a * KS, y: b * KS, w: (c - a) * KS, h: (d - b) * KS, lava: !!l }));
const FALLSTREAK = Array.from({ length: 40 }, (_, i) => ({ o: Math.random(), l: rand(.15, .45), s: rand(.8, 1.3), c: i % 3 }));
function drawFalls(t, cx0, cy0, vw, vh) {
  for (const f of FALLS) {
    if (f.x > cx0 + vw || f.x + f.w < cx0 || f.y > cy0 + vh || f.y + f.h < cy0) continue;
    cx.save(); cx.beginPath(); cx.rect(f.x + 8, f.y + 10, f.w - 16, f.h - 30); cx.clip();
    const cols = Math.floor((f.w - 16) / 8);
    for (let i = 0; i < cols; i++) {
      const s = FALLSTREAK[i % 40], y = ((t * s.s * 1.6 + s.o) % 1) * (f.h + 60) - 60;
      cx.fillStyle = f.lava ? ["rgba(255,236,150,.75)", "rgba(255,170,70,.6)", "rgba(255,255,220,.8)"][s.c] : ["rgba(255,255,255,.75)", "rgba(190,235,255,.6)", "rgba(240,252,255,.85)"][s.c];
      cx.fillRect(Math.floor(f.x + 8 + i * 8), Math.floor(y), 4, Math.floor(s.l * f.h));
    }
    cx.restore();
    if (Math.random() < .5) {
      const x = rand(f.x + 6, f.x + f.w - 6), y = f.y + f.h - rand(14, 26);
      if (f.lava) { part({ x, y, vx: rand(-20, 20), vy: rand(-60, -20), life: rand(.5, 1), size: 4, col: pick(["#ffd27a", "#ff9a4a"]), g: 60 }); if (Math.random() < .3) smoke(x, y - 10, "#d9c4cc", .22) }
      else { part({ x, y, vx: rand(-40, 40), vy: rand(-70, -20), life: rand(.4, .8), size: pick([4, 6]), col: pick(["#ffffff", "#dff4ff"]), g: 220 }); if (Math.random() < .25) smoke(x, y, "#ffffff", .18) }
    }
  }
}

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
const CAM = { x: 4096, y: 4096, ox: 0, oy: 0 };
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
const SPR = {}, SPRS = 2; // sprites draw at 2 world px per sprite pixel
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
  const sc = (o && o.scale || 1) * SPRS, sx = (a.col0 || 0) + f, sy = a.row;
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
