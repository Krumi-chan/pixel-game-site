/* Eternal Realms sprite bosses. One shared controller runs all eight bosses from per-boss config (BCFG):
   dormant, awakening, roar, idle, move, attacks (tell -> hold -> strike -> follow-through -> recovery),
   stagger, phase changes, death and remains. Art comes from the atlases made by tools/bosses/build.py.
   Effects (BFX) are visual only; damage comes from hitboxes, PROJ projectiles and HAZ hazards (js/game.js).
   Dev tools: play.html?dev shows a boss selector and hitboxes, play.html?bosslab opens the animation viewer.
   Uses js/engine.js, js/game.js and BOSSES / FOES / makeFoe from js/foes.js. */

/* ---------- Atlases ---------- */
const BFILE = { golem: "cinder-golem", dragon: "inferno-dragon", boar: "thornback-boar", mushroom: "mushroom-king", scarab: "scarab-queen", sandworm: "dune-sandworm", wraith: "frost-wraith", yeti: "frost-yeti" };
const BATL = {}; // id -> { j: frame data, im: atlas image }
for (const [id, f] of Object.entries(BFILE)) fetch(`assets/sprites/bosses/${f}.json`).then(r => r.json()).then(j => { const im = new Image(); im.onload = () => BATL[id] = { j, im }; im.src = j.file }).catch(() => { });
// A frame is [x, y, w, h, ox, oy, fx, fy]: atlas rect, top-left from the anchor, front point (fist, mouth, horn) from the anchor. Source px.
function bFrame(id, seq, i) { const A = BATL[id], s = A && A.j.seq[seq]; return s ? s[clamp(i | 0, 0, s.length - 1)] : null }
const bCount = (id, seq) => { const A = BATL[id], s = A && A.j.seq[seq]; return s ? s.length : 1 };
const bScale = (b, seq) => b.cfg.scale * (seq.startsWith("atk-") && BATL[b.id] ? BATL[b.id].j.atkScale : 1);
const BTC = document.createElement("canvas"), BTX = BTC.getContext("2d"); BTC.width = BTC.height = 512;
// Draws one frame with its anchor at (x, y). The art faces right; face < 0 mirrors it. o: alpha, tint + tintA, sq, rot.
function drawBFrame(id, seq, i, x, y, s, face, o = {}) {
  const A = BATL[id], f = bFrame(id, seq, i); if (!f) return false;
  cx.save(); cx.translate(Math.round(x), Math.round(y)); if (o.rot) cx.rotate(o.rot); if (face < 0) cx.scale(-1, 1); if (o.sq) cx.scale(1 + o.sq, 1 - o.sq);
  if (o.alpha !== undefined) cx.globalAlpha *= o.alpha;
  const dx = f[4] * s, dy = f[5] * s, dw = f[2] * s, dh = f[3] * s;
  cx.drawImage(A.im, f[0], f[1], f[2], f[3], dx, dy, dw, dh);
  if (o.tint) { // flat-colour silhouette of the frame (hit flash, tell flash, enrage tint)
    BTX.globalCompositeOperation = "copy"; BTX.drawImage(A.im, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    BTX.globalCompositeOperation = "source-in"; BTX.fillStyle = o.tint; BTX.fillRect(0, 0, f[2], f[3]);
    cx.globalAlpha *= o.tintA ?? 1; cx.drawImage(BTC, 0, 0, f[2], f[3], dx, dy, dw, dh);
  }
  cx.restore(); return true;
}

/* ---------- Visual effects (no gameplay) ---------- */
const BFX = []; // { id, seq, x, y, t, ms, life, loop, face, s, ground, rot, vx, vy, follow, owner }
function bfx(b, seq, x, y, o = {}) {
  const e = Object.assign({ id: b.id, seq, x, y, t: 0, ms: 70, face: b.face, s: b.cfg.fxs || b.cfg.scale, owner: b, vx: 0, vy: 0 }, o);
  if (e.life === undefined) e.life = bCount(b.id, seq) * e.ms / 1000; BFX.push(e); return e;
}
function updBFX(dt) { for (let i = BFX.length - 1; i >= 0; i--) { const e = BFX[i]; e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.follow) e.follow(e); if (e.t >= e.life) BFX.splice(i, 1) } }
function drawBFX(ground) {
  for (const e of BFX) if (!!e.ground === ground) {
    const n = bCount(e.id, e.seq), k = Math.floor(e.t * 1000 / e.ms), i = e.frame ? e.frame(e) : e.loop ? k % n : Math.min(n - 1, k);
    drawBFrame(e.id, e.seq, i, e.x, e.y, e.s, e.face, { rot: e.rot, alpha: e.fade ? clamp((e.life - e.t) / e.fade, 0, 1) : 1 });
  }
}
// Projectiles and hazards made here carry bfx: { id, seq, ms, rot: "dir" | "spin", s }; game.js asks these to draw them.
function drawProjBfx(p) {
  const f = p.bfx, n = bCount(f.id, f.seq), i = Math.floor(T * 1000 / (f.ms || 80)) % n;
  const rot = f.rot === "dir" ? Math.atan2(p.vy, p.vx) : f.rot === "spin" ? T * 12 : 0;
  return drawBFrame(f.id, f.seq, i, 0, 0, f.s, f.rot === "dir" || p.vx >= 0 ? 1 : -1, { tint: p.mine ? "#ffe27a" : null, tintA: .45, rot });
}
function drawHazBfx(h) {
  const f = h.bfx, n = bCount(f.id, f.seq), k = h.t / h.life;
  if (h.kind === "wave") { // the ring art matches the hitbox while it is small; past 1.1x it would turn into giant pixels, so the stroked ring takes over
    const i = Math.min(n - 1, Math.floor(k * n * 2)), fr = bFrame(f.id, f.seq, i); if (!fr || 2 * h.r / fr[2] > 1.1) return false; return drawBFrame(f.id, f.seq, i, h.x, h.y, 2 * h.r / fr[2], 1) }
  if (h.kind === "pool") { const fr = bFrame(f.id, f.seq, 0); if (!fr) return false; const i = h.t < (h.delay || 0) ? 0 : f.end && h.life - h.t < .5 ? n - 1 : (f.hold ? f.hold[0] + Math.floor(T * 1000 / (f.ms || 110)) % (f.hold[1] - f.hold[0] + 1) : Math.floor(T * 1000 / (f.ms || 110)) % n); return drawBFrame(f.id, f.seq, i, h.x, h.y, 2 * h.r / fr[2] * (f.k || 1), 1, { alpha: Math.min(1, (h.life - h.t) * 2) }) }
  if (h.kind === "line") return drawBFrame(f.id, f.seq, Math.floor(T * 1000 / (f.ms || 90)) % n, h.px, h.py, f.s, Math.cos(h.ang) < 0 ? -1 : 1);
  return false;
}

/* ---------- Gameplay helpers ---------- */
const bLift = b => b.z + (b.cfg.hover ? b.cfg.hover + Math.sin(b.anim * 2.4) * 4 : 0);
// World point of a frame's front (rightmost reach), mirrored with the facing. k pulls it toward the body.
function bFront(b, seq, i, k = 1) { const f = bFrame(b.id, seq, i), s = bScale(b, seq); return f ? { x: b.x + b.face * f[6] * s * k, y: b.y - bLift(b) + f[7] * s } : { x: b.x + b.face * b.r, y: b.y - b.h * .5 } }
function curFrame(b) { const a = b.act; if (!a) return 0; const st = a.stages[a.si]; return stageFrame(st, a.st, a.spd) }
function stageFrame(st, t, spd) { if (!Array.isArray(st.f)) return st.f; if (st.cyc) return st.f[Math.floor(t / st.cyc) % st.f.length]; return st.f[Math.min(st.f.length - 1, Math.floor(t * spd / st.d * st.f.length))] }
const bq = (b, delay, fn) => b.q.push({ t: delay, fn }); // timed boss events, dropped when the boss dies or resets
const towardP = (b, x, y) => Math.atan2(P.y - 24 - y, P.x - x);
function areaHit(b, x, y, r, mult, kind) { if (!P.dead && dist(x, y, P.x, P.y) < r + 8) { const h = hurtPlayer(b.atk * mult, { x, y, noJump: 1 }, kind || "area"); if (h) b.hitAt = b.clock; return h } }
function bshot(b, seq, x, y, ang, sp, o = {}) {
  const p = Object.assign({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, kind: "bfx", r: 10, life: 3, dmg: b.atk, reflect: true, from: b, hits: new Set(), bfx: { id: b.id, seq, ms: 80, rot: "dir", s: b.cfg.fxs || b.cfg.scale } }, o);
  if (o.bfx) p.bfx = Object.assign({ id: b.id, seq, ms: 80, s: b.cfg.fxs || b.cfg.scale }, o.bfx);
  PROJ.push(p); return p;
}
// A wave born with the impact that just hit the hero cannot hit again (one landing = one hit).
function bwave(b, x, y, seq, o = {}) { const h = Object.assign({ kind: "wave", x, y, r: 12, sp: 300, w: 22, life: 1.3, t: 0, dmg: b.atk * .8, col: b.cfg.wcol, from: b, bfx: { id: b.id, seq }, hit: b.hitAt !== undefined && b.clock - b.hitAt < .05 }, o); HAZ.push(h); return h }
function bmark(b, x, y, r, life, done, col) { const h = { kind: "mark", x, y, r, life, t: 0, col: col || "rgba(255,90,90,.45)", from: b, done }; HAZ.push(h); return h }
function bpool(b, x, y, seq, r, life, dmg, o = {}) { const h = Object.assign({ kind: "pool", x, y, r, life, t: 0, tick: o.delay || 0, dmg, fill: "rgba(0,0,0,0)", cols: o.cols || ["#ffffff"], from: b, bfx: Object.assign({ id: b.id, seq }, o.fx) }, o); HAZ.push(h); return h }
function bline(b, x, y, ang, seq, o = {}) { const h = Object.assign({ kind: "line", x, y, ang, d: 0, sp: 300, len: 110, life: 2.2, t: 0, dmg: b.atk * .8, cols: ["#f1d3a0", "#d9b07a"], fill: "rgba(0,0,0,0)", from: b, bfx: { id: b.id, seq, s: b.cfg.fxs || b.cfg.scale } }, o); HAZ.push(h); return h }
function bsummon(b, type, x, y, seq, max) {
  if (FOES.filter(e => e.minion === b && !e.dead).length >= (max || 4) || !walkable(x, y)) return;
  const e = bfx(b, seq, x, y - 10, { ms: 110, ground: true }); bq(b, e.life * .7, () => { const m = makeFoe(type, x, y, Math.max(1, b.lvl - 2)); m.minion = b; FOES.push(m); burst(x, y, 10, ["#ffffff", b.col2], 160, .4, 4) });
}
// Jump in code: the sprite rises by z, the shadow and a red ring mark the landing spot.
function bjump(b, tx, ty, dur, hgt, onLand, noMark) { b.jump = { sx: b.x, sy: b.y, tx, ty, t: 0, dur, hgt, onLand }; if (!noMark) bmark(b, tx, ty, b.r * 1.4, dur) }
function updJump(b, dt) {
  const j = b.jump; j.t += dt; const k = Math.min(1, j.t / j.dur);
  moveEnt(b, lerp(j.sx, j.tx, k) - b.x, lerp(j.sy, j.ty, k) - b.y); b.z = Math.sin(Math.PI * k) * j.hgt;
  if (k >= 1) { b.z = 0; b.jump = null; j.onLand && j.onLand() }
}
function groundFront(b, a, i, k) { const p = bFront(b, a.seq, i ?? 2, k ?? .8); return { x: p.x, y: b.y + 6 } }
// Standard attack: c1 anticipation, c2 held telegraph, c3 strike, c4 follow-through, c5-6 vulnerable recovery.
const std = (t1, t2, s, f, r) => [{ f: 0, d: t1, tell: 1, face: 1, ev: "tell" }, { f: 1, d: t2, tell: 1, face: 1, ev: "hold" }, { f: 2, d: s, live: 1, ev: "strike" }, { f: 3, d: f, live: 1, ev: "follow" }, { f: [4, 5], d: r, rec: 1, ev: "recover" }];
// Body "cast" row (c5 charge, c6 release) for spells that have no attack row of their own.
const castSt = (t, s, r) => [{ f: 0, d: t * .5, tell: 1, face: 1, ev: "tell" }, { f: 0, d: t * .5, tell: 1, face: 1, ev: "hold" }, { f: 1, d: s, ev: "strike" }, { f: [1, 0], d: r, rec: 1, ev: "recover" }];
const fxFront = (b, a, seq, o) => { const p = bFront(b, a.seq, 2, .85); bfx(b, seq, p.x, p.y, Object.assign({ ms: 55 }, o)) };
// Red ground decal for the rest of the telegraph.
const tele = (b, a, x, y, r) => { const left = a.stages.slice(a.si).filter(s => s.tell).reduce((s, q) => s + q.d, 0) / a.spd; bmark(b, x, y, r, Math.max(.2, left)) };
const nPh = (b, list) => list[Math.min(list.length, b.phase) - 1];
function fan(b, seq, x, y, n, spread, sp, o) { const base = towardP(b, x, y); for (let i = 0; i < n; i++) bshot(b, seq, x, y, base + (i - (n - 1) / 2) * spread, sp, o) }
function charge(b, a, dt, sp, dustSeq) { // run in a line; a wall leaves the boss stuck (punish window)
  if (a.ang === undefined) a.ang = Math.atan2(P.y - b.y, P.x - b.x), b.face = Math.cos(a.ang) < 0 ? -1 : 1;
  const bump = moveEnt(b, Math.cos(a.ang) * sp * dt, Math.sin(a.ang) * sp * dt);
  if ((a.dust = (a.dust || 0) - dt) <= 0) { a.dust = .12; bfx(b, dustSeq, b.x - b.face * b.r * .8, b.y - 10, { ms: 60, face: -b.face, ground: true }) }
  if (!a.hit && dist(b.x, b.y, P.x, P.y) < b.r + 16) { const r = hurtPlayer(b.atk * 1.2, b); if (r) a.hit = 1; if (r === "parry") return endAct(b, true) }
  if (bump) { shake(.6); snd("boss-slam"); burst(b.x + b.face * b.r, b.y - 30, 20, ["#ffffff", b.col2], 260, .6, 6); popText(b.x, b.y - b.h - 20, "STUCK!", "#ffe27a", true); endAct(b, true); b.stagger = 1.5 }
}

/* ---------- Per-boss config ----------
   All numbers are provisional starting values (Design/Bosses in the vault gives only tell/active/recovery
   ranges). scale: world px per source px (hard bosses stand taller than the easy one of their biome).
   r: hurt radius, h: height for hit sparks, hw/hh: collision body. Attack t: [anticipation, held tell,
   strike, follow-through, recovery] in seconds; rng: [min, max] distance to pick it; cd: own cooldown;
   w: weight; ph: first phase it appears in; hit: melee hitbox around the front point (r world px, dmg x atk).
   chain: attacks in a row per phase before the long rest; phases: hp fractions that start phase 2, 3. */
const BCFG = {
  golem: {
    scale: .625, r: 46, h: 118, wcol: "rgba(255,170,90,.9)", hw: 30, hh: 12, spd: 55, keep: 110, rest: 1.3, chain: [1, 2], phases: [.5],
    ms: { dormant: 700, idle: 230, move: 170 },
    atk: {
      punch: { t: [.35, .35, .12, .15, 1.0], rng: [0, 150], cd: 2.2, w: 3, hit: { r: 58, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-burst"); snd("swing-heavy", { rate: .6 }); shake(.3) } },
      slam: { t: [.4, .35, .12, .2, 1.2], rng: [0, 320], cd: 3.5, w: 2, tell: (b, a) => { const p = groundFront(b, a); tele(b, a, p.x, p.y, 70) },
        strike: (b, a) => { const p = groundFront(b, a); shake(.6); snd("boss-slam"); areaHit(b, p.x, p.y, 70, 1.3); bwave(b, p.x, p.y, "fx-shockwave", { sp: 300 }); if (b.phase > 1) bq(b, .4, () => bwave(b, p.x, p.y, "fx-shockwave", { sp: 260 })) } },
      ember: { t: [.3, .35, .15, .15, .8], rng: [140, 520], cd: 3, w: 2, strike: (b, a) => {
        const s = bFront(b, a.seq, 2, .6); snd("fireball-cast", { rate: .7 });
        for (let i = 0; i < nPh(b, [3, 5]); i++) { const tx = P.x + rand(-110, 110), ty = P.y + rand(-80, 80), ld = .9 + i * .08; bmark(b, tx, ty, 38, ld);
          PROJ.push({ lob: 1, sx: s.x, sy: s.y, tx, ty, lt: 0, ld, arc: 150, x: s.x, y: s.y, vx: tx - s.x, vy: 0, r: 10, kind: "bfx", life: 9, from: b, hits: new Set(), bfx: { id: b.id, seq: "fx-ember", ms: 80, rot: "dir", s: .5 },
            land: p => { bfx(b, "fx-burst", p.tx, p.ty - 10, { ms: 50, s: .4 }); areaHit(b, p.tx, p.ty, 38, .8); if (b.phase > 1) bpool(b, p.tx, p.ty, "fx-lava-pool", 34, 2.5, b.atk * .3, { fx: { ms: 130 } }) } }) } } },
      pools: { seq: "cast", stages: () => castSt(.7, .3, .6), ph: 2, rng: [0, 700], cd: 9, w: 1, strike: b => { snd("fireball-cast", { rate: .5 }); for (let i = 0; i < 3; i++) { const x = P.x + rand(-150, 150), y = P.y + rand(-100, 100); bmark(b, x, y, 60, .8, () => bpool(b, x, y, "fx-lava-pool", 60, 4.5, b.atk * .45, { fx: { ms: 130 } }), "rgba(255,120,60,.45)") } } }
    }
  },
  dragon: {
    scale: .75, r: 54, h: 150, wcol: "rgba(255,170,110,.9)", hw: 38, hh: 14, spd: 70, keep: 170, rest: 1.2, chain: [1, 2, 2], phases: [.66, .33],
    ms: { dormant: 650, idle: 200, move: 140 },
    atk: {
      claw: { t: [.3, .3, .1, .12, .8], rng: [0, 170], cd: 2, w: 3, hit: { r: 64, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-smear"); snd("swing-heavy", { rate: .7 }) } },
      fireball: { seq: "cast", stages: () => castSt(.8, .3, .6), rng: [150, 600], cd: 2.5, w: 3, strike: (b, a) => { const p = bFront(b, "cast", 1); fan(b, "fx-fireball", p.x, p.y, nPh(b, [3, 4, 5]), .2, 280, { r: 12 }); snd("fireball-cast", { rate: .8 }) } },
      breath: { stages: () => [{ f: 0, d: .45, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .4, tell: 1, face: 1, ev: "hold" }, { f: 2, d: 1.0, ev: "strike", tick: breathTick }, { f: 3, d: .2 }, { f: [4, 5], d: .9, rec: 1 }],
        rng: [0, 320], cd: 5, w: 2, tell: (b, a) => { a.ang = towardP(b, bFront(b, a.seq, 2).x, bFront(b, a.seq, 2).y); snd("fire-breath", { rate: .6, vol: .4 }) }, strike: () => snd("fire-breath", { vol: 1.2 }) },
      leap: { stages: () => leapSt(.8), rng: [160, 600], cd: 5, w: 2, hold: b => b.leapT = { x: P.x, y: P.y },
        strike: b => { snd("jump", { rate: .5 }); bjump(b, b.leapT.x, b.leapT.y, .8, 170, () => { shake(.7); snd("boss-slam"); bfx(b, "fx-meteor-hit", b.x, b.y - 30, { ms: 70 }); areaHit(b, b.x, b.y, 90, 1.3); if (b.phase > 1) bwave(b, b.x, b.y, "fx-meteor-hit", { sp: 280, dmg: b.atk * .7, bfx: null }) }) } },
      meteor: { t: [.4, .5, .4, .3, .9], ph: 2, rng: [0, 700], cd: 8, w: 1.5, strike: b => { snd("boss-roar", { rate: 1.2, vol: .5 }); for (let i = 0; i < nPh(b, [0, 6, 9]); i++) bq(b, i * .2, () => meteorAt(b, P.x + rand(-160, 160), P.y + rand(-110, 110))) } }
    },
    onPhase: (b, n) => { if (n === 3) for (let i = 0; i < 4; i++) { const q = i * 1.57 + .4; bpool(b, b.hx + Math.cos(q) * 200, b.hy + Math.sin(q) * 130, "fx-meteor-hit", 56, 30, b.atk * .4, { fill: "rgba(255,110,50,.4)", cols: ["#ffb86a", "#ff7a3a"], bfx: null }) } }
  },
  boar: {
    scale: .625, r: 50, h: 100, wcol: "rgba(200,235,150,.9)", hw: 40, hh: 14, spd: 85, keep: 120, rest: 1.1, chain: [1, 2, 3], phases: [.66, .33],
    ms: { dormant: 650, idle: 200, move: 110 },
    atk: {
      gore: { t: [.25, .25, .1, .12, .7], rng: [0, 150], cd: 2, w: 3, hit: { r: 60, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-smear", { ms: 45 }); snd("swing-heavy", { rate: .9 }) } },
      charge: { stages: () => chargeSt(), rng: [120, 650], cd: 4, w: 3, hold: (b, a) => { a.ang = Math.atan2(P.y - b.y, P.x - b.x); a.n = a.n || 0 }, strike: () => snd("boss-roar", { rate: 1.4, vol: .5 }), run: (b, a, dt) => charge(b, a, dt, 540, "fx-dust"), reps: [1, 2, 3] },
      thorns: { t: [.3, .3, .12, .12, .8], rng: [120, 520], cd: 3, w: 2, strike: (b, a) => { const p = bFront(b, a.seq, 2, .5); fan(b, "fx-thorn", p.x, p.y - 20, nPh(b, [5, 6, 7]), .17, 300, { bfx: { rot: "spin", s: .4 }, r: 9 }); snd("swing", { rate: .7 }) } },
      stomp: { t: [.35, .35, .1, .15, .9], rng: [0, 300], cd: 3.5, w: 2, tell: b => tele(b, b.act, b.x, b.y, 80), strike: b => { shake(.5); snd("boss-slam", { rate: 1.1 }); areaHit(b, b.x, b.y, 80, 1.1); bwave(b, b.x, b.y, "fx-leafwave", { sp: 280 }) } }
    }
  },
  mushroom: {
    scale: .625, r: 50, h: 135, wcol: "rgba(255,200,215,.9)", hw: 32, hh: 12, spd: 60, keep: 130, rest: 1.2, chain: [1, 2, 2], phases: [.66, .33],
    ms: { dormant: 750, idle: 220, move: 160 },
    atk: {
      bash: { t: [.3, .3, .1, .12, .8], rng: [0, 150], cd: 2, w: 3, hit: { r: 64, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-stars", { ms: 50 }); snd("boss-slam", { rate: 1.5, vol: .6 }) } },
      bounce: { stages: b => bounceSt(nPh(b, [2, 3, 3])), rng: [0, 500], cd: 4, w: 2 },
      spores: { t: [.35, .3, .15, .15, .8], rng: [0, 600], cd: 5, w: 2, strike: b => { snd("spore-burst"); for (let i = 0; i < nPh(b, [3, 4, 5]); i++) { const x = P.x + rand(-140, 140), y = P.y + rand(-90, 90); bpool(b, x, y, "fx-spore-cloud", 62, 4.5, b.atk * .4, { delay: .5, fx: { ms: 140, hold: [2, 3], end: 1, k: .9 } }) } } },
      summon: { t: [.35, .4, .2, .2, .9], rng: [0, 700], cd: 10, w: 1, strike: b => { snd("spore-burst", { rate: .8 }); for (let i = 0; i < 3; i++) { const q = i * 2.1 + rand(0, .5); bsummon(b, "sproutling", b.x + Math.cos(q) * 120, b.y + Math.sin(q) * 80, "fx-sprout", 4) } } }
    }
  },
  scarab: {
    scale: .6875, r: 50, h: 120, wcol: "rgba(245,215,160,.9)", hw: 40, hh: 14, spd: 80, keep: 140, rest: 1.1, chain: [1, 2, 2], phases: [.66, .33],
    ms: { dormant: 700, idle: 190, move: 120 },
    atk: {
      thrust: { t: [.3, .25, .1, .12, .8], rng: [0, 160], cd: 2, w: 3, hit: { r: 58, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-smear", { ms: 50 }); snd("swing-heavy", { rate: 1.1 }) } },
      spit: { t: [.3, .3, .1, .1, .7], rng: [120, 560], cd: 2.5, w: 3, strike: (b, a) => { const p = bFront(b, a.seq, 2); fan(b, "fx-gold", p.x, p.y, nPh(b, [3, 4, 5]), .18, 290, { bfx: { rot: 0, s: .4 }, r: 10 }); snd("sand-rumble", { rate: 1.5, vol: .6 }) } },
      storm: { t: [.4, .45, .25, .3, 1.0], rng: [0, 700], cd: 9, w: 1.5, strike: b => { snd("sand-rumble"); shake(.4); for (let i = 0; i < nPh(b, [1, 2, 3]); i++) bq(b, i * .45, () => bwave(b, b.x, b.y, "fx-sandwave", { sp: 260 })); for (let i = 0; i < 2; i++) { const q = rand(0, 6.28); bsummon(b, "scorpion", b.x + Math.cos(q) * 140, b.y + Math.sin(q) * 90, "fx-scorpion", 4) } } },
      leap: { stages: () => leapSt(.75), ph: 2, rng: [150, 600], cd: 5, w: 2, hold: b => b.leapT = { x: P.x, y: P.y },
        strike: b => { snd("jump", { rate: .6 }); bjump(b, b.leapT.x, b.leapT.y, .75, 150, () => { shake(.6); snd("boss-slam"); areaHit(b, b.x, b.y, 84, 1.2); bwave(b, b.x, b.y, "fx-sandwave", { sp: 300 }) }) } }
    }
  },
  sandworm: {
    scale: .75, r: 50, h: 160, wcol: "rgba(240,210,150,.9)", hw: 34, hh: 14, spd: 65, keep: 150, rest: 1.2, chain: [1, 2, 2], phases: [.66, .33], noHop: 1,
    ms: { dormant: 800, idle: 200, move: 150 },
    atk: {
      tail: { t: [.3, .3, .12, .15, .8], rng: [0, 170], cd: 2.2, w: 3, hit: { r: 90, dmg: 1, ground: 1 }, strike: (b, a) => { fxFront(b, a, "fx-smear", { ms: 50 }); snd("swing-heavy", { rate: .6 }); shake(.3) } },
      burrow: { stages: () => burrowSt(), rng: [0, 700], cd: 6, w: 2 },
      spit: { t: [.3, .35, .1, .1, .7], rng: [120, 600], cd: 2.5, w: 3, strike: (b, a) => { const p = bFront(b, a.seq, 2); for (let k = 0; k < nPh(b, [1, 2, 3]); k++) bq(b, k * .25, () => fan(b, "fx-sand", p.x, p.y, 5, .17, 280, { bfx: { rot: "spin", s: .35 }, r: 10 })); snd("sand-rumble", { rate: 1.5, vol: .6 }) } },
      thrash: { t: [.35, .35, .15, .25, .9], rng: [0, 500], cd: 4.5, w: 2, strike: b => { shake(.5); snd("sand-rumble", { vol: .8 }); const n = nPh(b, [3, 4, 5]), base = towardP(b, b.x, b.y); for (let i = 0; i < n; i++) bline(b, b.x, b.y, base + (i - (n - 1) / 2) * .45, "fx-sandwave") } },
      quicksand: { seq: "cast", stages: () => castSt(.7, 3, .6), ph: 3, rng: [0, 600], cd: 12, w: 1, strike: b => { snd("sand-rumble", { rate: .6, vol: 1.2 }); bfx(b, "fx-erupt", b.x, b.y - 10, { ms: 90, ground: true }) }, tick: quickTick }
    }
  },
  wraith: {
    scale: .6875, r: 40, h: 150, wcol: "rgba(210,235,255,.9)", hw: 22, hh: 10, spd: 75, keep: 170, rest: 1.1, chain: [1, 2, 3], phases: [.66, .33], hover: 18, noHop: 1,
    ms: { dormant: 800, idle: 210, move: 160 },
    atk: {
      claw: { t: [.3, .25, .1, .12, .7], rng: [0, 160], cd: 2, w: 3, hit: { r: 58, dmg: 1.1 }, strike: (b, a) => { fxFront(b, a, "fx-smear", { ms: 50 }); snd("ice-shatter", { rate: 1.3, vol: .6 }) } },
      blink: { stages: () => blinkSt(), rng: [0, 700], cd: 4, w: 2 },
      volley: { t: [.3, .35, .12, .12, .7], rng: [120, 600], cd: 2.5, w: 3, strike: (b, a) => { const p = bFront(b, a.seq, 2); fan(b, "fx-shard", p.x, p.y, nPh(b, [3, 5, 7]), .16, 300, { bfx: { rot: "dir", s: .45 }, r: 9 }); snd("ice-shatter") } },
      glacier: { t: [.35, .4, .2, .2, .9], rng: [0, 600], cd: 5, w: 2, strike: b => { snd("ice-shatter", { rate: .6 }); for (let i = 0; i < nPh(b, [4, 6, 8]); i++) spikeAt(b, P.x + rand(-150, 150), P.y + rand(-100, 100), .8 + i * .05) } },
      blizzard: { seq: "cast", stages: () => castSt(.7, .4, .8), ph: 3, rng: [0, 800], cd: 11, w: 1, strike: b => { snd("boss-roar", { rate: 1.6, vol: .5 }); for (let i = 0; i < 14; i++) bq(b, i * .15, () => spikeAt(b, P.x + rand(-200, 200), P.y + rand(-140, 140), .75)) } }
    }
  },
  yeti: {
    scale: .8125, r: 56, h: 170, wcol: "rgba(215,235,255,.95)", hw: 40, hh: 14, spd: 70, keep: 130, rest: 1.5, chain: [1, 2, 3], phases: [.66, .33],
    ms: { dormant: 750, idle: 220, move: 150 },
    atk: {
      punch: { t: [.3, .3, .1, .12, .8], rng: [0, 160], cd: 2, w: 3, hit: { r: 66, dmg: 1.15 }, strike: (b, a) => { fxFront(b, a, "fx-burst", { ms: 50 }); snd("swing-heavy", { rate: .55 }); shake(.35) } },
      charge: { stages: () => chargeSt(), rng: [140, 650], cd: 4.5, w: 2, hold: (b, a) => { a.ang = Math.atan2(P.y - b.y, P.x - b.x) }, strike: () => snd("boss-roar", { rate: 1.3, vol: .6 }), run: (b, a, dt) => charge(b, a, dt, 560, "fx-snow"), reps: [1, 1, 2] },
      boulder: { t: [.3, .4, .12, .12, .8], rng: [140, 650], cd: 3, w: 2, strike: (b, a) => { const p = bFront(b, a.seq, 2, .7); for (let k = 0; k < nPh(b, [1, 1, 2]); k++) bq(b, k * .3, () => bshot(b, "fx-boulder", p.x, p.y, towardP(b, p.x, p.y), 300, { r: 22, dmg: b.atk * 1.3, dmgMult: 1.2, bfx: { rot: "spin", s: .5 }, onGone: q => bfx(b, "fx-boulder-shatter", q.x, q.y, { ms: 70, s: .5 }) })); snd("swing-heavy", { rate: .5 }) } },
      slam: { t: [.35, .4, .1, .2, 1.0], rng: [0, 340], cd: 3.5, w: 2, tell: b => tele(b, b.act, b.x + b.face * 40, b.y, 85), strike: b => { shake(.7); snd("boss-slam"); snd("ice-shatter"); areaHit(b, b.x + b.face * 40, b.y, 85, 1.3); bwave(b, b.x, b.y, "fx-spikewave", { sp: 290 }); if (b.phase > 1) bq(b, .4, () => bwave(b, b.x, b.y, "fx-spikewave", { sp: 250 })) } }
    }
  }
};
// Shared stage lists for the special rows.
const leapSt = air => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .4, tell: 1, face: 1, ev: "hold" }, { f: 2, d: air, ev: "strike" }, { f: 3, d: .2 }, { f: [4, 5], d: 1.0, rec: 1 }];
const chargeSt = () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .35, tell: 1, ev: "hold" }, { f: [2, 3], cyc: .08, d: 1.1, ev: "strike", tick: (b, a, dt) => a.def.run(b, a, dt) }, { f: 3, d: .15, ev: "again" }, { f: [4, 5], d: .9, rec: 1 }];
const bounceSt = n => { const s = [{ f: 0, d: .3, tell: 1, face: 1 }, { f: 1, d: .3, tell: 1, face: 1 }]; for (let i = 0; i < n; i++) s.push({ f: 2, d: .55, ev: "hop" }, { f: 3, d: .14, live: 0 }); s.push({ f: [4, 5], d: .9, rec: 1 }); return s };
const burrowSt = () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .25, ev: "dive" }, { f: 2, d: .2, inv: 1 }, { hide: 1, d: 1.5, ev: "under", tick: burrowTick }, { hide: 1, d: .6, ev: "rise" }, { f: 3, d: .12, ev: "erupt" }, { f: 4, d: .15 }, { f: 5, d: .9, rec: 1 }];
const blinkSt = () => [{ f: 0, d: .2, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .15, inv: 1 }, { f: 2, d: .15, inv: 1, ev: "vanish" }, { hide: 1, d: .45, ev: "mark" }, { f: 3, d: .12, ev: "appear" }, { f: 4, d: .15 }, { f: 5, d: .6, rec: 1 }];
// Special events shared by those rows.
const BEV = {
  hop: (b, a) => { const tx = P.x, ty = P.y; snd("jump", { rate: .7 }); bjump(b, tx, ty, .5 / a.spd, 110, () => { shake(.45); snd("boss-slam", { rate: 1.3 }); bfx(b, "fx-stars", b.x, b.y - 20, { ms: 45 }); areaHit(b, b.x, b.y, 76, 1); bwave(b, b.x, b.y, "fx-shockwave", { sp: 260 }) }) },
  again: (b, a) => { a.n = (a.n || 0) + 1; if (a.n < nPh(b, a.def.reps)) { a.si = 0; a.st = 0; a.ang = undefined; a.hit = 0; a.repeat = 1 } },
  dive: b => { snd("sand-rumble"); bfx(b, "fx-erupt", b.x, b.y - 10, { ms: 80, ground: true }) },
  under: b => { b.mound = bfx(b, "fx-mound", b.x, b.y - 6, { loop: 1, ms: 90, life: 99, ground: true, follow: e => { e.x = b.x; e.y = b.y - 6 } }) },
  rise: (b, a) => { if (b.mound) b.mound.life = 0; a.tx = P.x; a.ty = P.y; bmark(b, a.tx, a.ty, 84, .6 / a.spd, null, "rgba(255,200,120,.5)"); snd("sand-rumble", { rate: 1.4 }) },
  erupt: (b, a) => { b.x = a.tx; b.y = a.ty; shake(.6); snd("boss-slam"); bfx(b, "fx-erupt", b.x, b.y - 20, { ms: 70 }); areaHit(b, b.x, b.y, 84, 1.4); if (b.phase > 1) bwave(b, b.x, b.y, "fx-sandwave", { sp: 300, bfx: null }) },
  vanish: b => { bfx(b, "fx-blink", b.x, b.y - bLift(b) - 60, { ms: 60 }); snd("ice-shatter", { rate: .7 }) },
  mark: (b, a) => { const q = rand(0, 6.283); let x = P.x + Math.cos(q) * 170, y = P.y + Math.sin(q) * 110; if (!walkable(x, y)) { x = P.x; y = P.y - 120 } if (!walkable(x, y)) { x = b.x; y = b.y } b.x = x; b.y = y; bmark(b, x, y, 60, .45 / a.spd, null, "rgba(170,220,255,.5)") },
  appear: b => { b.face = P.x < b.x ? -1 : 1; bfx(b, "fx-blink", b.x, b.y - bLift(b) - 60, { ms: 60 }); shake(.3); snd("ice-shatter"); if (b.phase > 1) for (let i = 0; i < 10; i++) bshot(b, "fx-shard", b.x, b.y - 60, i / 10 * 6.283, 220, { bfx: { rot: "dir", s: .4 }, r: 8 }) }
};
function breathTick(b, a, dt) { // fire stream from the mouth: sprites for the eye, a cone check for damage
  const m = bFront(b, a.seq, 2, .95); a.ang += clamp(angDiff(towardP(b, m.x, m.y), a.ang), -.6 * dt, .6 * dt);
  const base = b.face > 0 ? 0 : Math.PI; a.ang = base + clamp(angDiff(a.ang, base), -1.1, 1.1); // the stream stays in front of the head
  if ((a.fx = (a.fx || 0) - dt) <= 0) { a.fx = .07; const v = 360; bfx(b, "fx-breath", m.x, m.y, { ms: 60, loop: 1, life: .55, vx: Math.cos(a.ang) * v, vy: Math.sin(a.ang) * v, rot: b.face > 0 ? a.ang : a.ang - Math.PI, s: .55, fade: .2 }) }
  if ((a.tk = (a.tk || 0) - dt) <= 0 && dist(m.x, m.y, P.x, P.y - 20) < 250 && Math.abs(angDiff(Math.atan2(P.y - 20 - m.y, P.x - m.x), a.ang)) < .3) { a.tk = .3; hurtPlayer(b.atk * .7, { x: m.x, y: m.y, noJump: 1 }, "unparryable") }
}
function burrowTick(b, a, dt) { const ang = Math.atan2(P.y - b.y, P.x - b.x); if (dist(b.x, b.y, P.x, P.y) > 30) moveEnt(b, Math.cos(ang) * 230 * dt, Math.sin(ang) * 230 * dt) }
function quickTick(b, a, dt) { // phase 3 quicksand: pulls the hero toward the mouth while the cast is held
  if (a.si !== 2 || P.dead) return; const d = dist(P.x, P.y, b.x, b.y); if (d < 520 && P.z < 10) moveEnt(P, (b.x - P.x) / d * 70 * dt, (b.y - P.y) / d * 70 * dt);
  if (Math.random() < .5) part({ x: b.x + rand(-220, 220), y: b.y + rand(-140, 140), vx: 0, vy: 0, life: .6, size: 4, col: pick(["#f1d3a0", "#d9b07a"]), g: 0 });
  if ((a.tk = (a.tk || 0) - dt) <= 0) { a.tk = .5; areaHit(b, b.x, b.y, 70, .6) }
}
function meteorAt(b, x, y) {
  const tell = .9, m = bfx(b, "fx-meteor", x - 140, y - 420, { loop: 1, ms: 80, life: tell, vx: 140 / tell, vy: 420 / tell, s: .55 });
  bmark(b, x, y, 60, tell, () => { bfx(b, "fx-meteor-hit", x, y - 20, { ms: 70, s: .6 }); shake(.3); snd("fireball-explode", { vol: .8 }); areaHit(b, x, y, 60, 1) }, "rgba(255,90,40,.5)");
  return m;
}
function spikeAt(b, x, y, tell) { // ice spike: grows (c1-2) during the tell, holds (c3-4) when it hits, shatters (c5-6)
  bfx(b, "fx-spike", x, y - 26, { s: .5, life: tell + .5, frame: e => e.t < tell ? Math.min(1, Math.floor(e.t / tell * 2)) : e.t < tell + .25 ? 2 + Math.floor((e.t - tell) / .125) % 2 : 4 + Math.min(1, Math.floor((e.t - tell - .25) / .12)) });
  bmark(b, x, y, 32, tell, () => { snd("ice-shatter", { vol: .5 }); areaHit(b, x, y, 32, .9) }, "rgba(170,220,255,.55)");
}

/* ---------- Controller ---------- */
function resetBoss(b) {
  const c = b.cfg = BCFG[b.id];
  Object.assign(b, { x: b.hx, y: b.hy, hp: b.mhp, state: me.bosses[b.id] ? "gone" : "sleep", t: 0, cd: 1.5, act: null, face: -1, flash: 0, tellFlash: 0, stagger: 0, inv: false, z: 0, vz: 0, dead: false, boss: true, phase: 1, anim: 0,
    r: c.r, h: c.h, hw: c.hw, hh: c.hh, hide: false, step: 0, mode: "idle", modeT: 0, q: [], cds: {}, clock: 0, chain: 0, lastK: null, jump: null, mound: null, moving: false }); // r/h/hw/hh here replace the old BOSSES values
}
BOSSES.forEach(b => { resetBoss(b); b.onParry = perfect => { b.stagger = perfect ? 1.6 : 1.1; if (b.act) endAct(b, true); dealDmg(b, perfect ? 2 : 1, { kb: 0, stop: 0, noCounter: 1 }); popText(b.x, b.y - b.h - 20, "STAGGER", "#ffe27a", true) } });
function clearBossStuff(b) { // projectiles, hazards, effects and queued events that belong to this boss
  for (let i = PROJ.length - 1; i >= 0; i--) if (PROJ[i].from === b && !PROJ[i].mine) PROJ.splice(i, 1);
  for (let i = HAZ.length - 1; i >= 0; i--) if (HAZ[i].from === b) HAZ.splice(i, 1);
  for (let i = BFX.length - 1; i >= 0; i--) if (BFX[i].owner === b) BFX.splice(i, 1);
  b.q.length = 0; b.jump = null;
}
function resetFoes() { FOES = []; PROJ.length = 0; HAZ.length = 0; BFX.length = 0; BOSSES.forEach(resetBoss); activeBoss = null; CINE = null; if (window.UI) UI.music() }
function bossDie(b) {
  if (b.act) endAct(b, true); clearBossStuff(b);
  b.dead = true; b.state = "dying"; b.t = 2.4; b.hide = false; b.inv = true; b.z = 0; me.bosses[b.id] = true;
  slowmo(1, .3); hitstop(.3); flash(.7, "#ffffff"); shake(.8); snd("boss-roar", { rate: .7 }); FOES.forEach(e => { if (!e.dead) killFoe(e) });
}
function startAct(b, k) {
  const d = b.cfg.atk[k], a = { k, def: d, seq: d.seq || "atk-" + k, si: 0, st: 0, spd: 1 + .1 * (b.phase - 1), n: 0, hit: 0 };
  a.stages = d.stages ? d.stages(b) : std(...d.t); b.act = a; b.mode = "atk"; b.lastK = k; b.face = P.x < b.x ? -1 : 1; enterStage(b, a);
}
function enterStage(b, a) {
  const st = a.stages[a.si]; b.hide = !!st.hide; b.inv = !!(st.inv || st.hide); a.live = 0;
  if (a.si === 0 && !a.repeat) { b.tellFlash = .1; snd("boss-slam", { rate: 2, vol: .25 }) } // every attack opens with a white flash and a tick
  if (st.ev) { const f = a.def[st.ev] || BEV[st.ev]; if (f) f(b, a) }
}
function endAct(b, cancelled) {
  const a = b.act; if (!a) return; b.act = null; b.hide = false; b.inv = false; b.mode = "idle"; b.modeT = 0; b.jump = null; b.z = 0;
  if (b.mound) { b.mound.life = 0; b.mound = null }
  b.cds[a.k] = b.clock + (a.def.cd || 2);
  b.chain++; if (cancelled || b.chain >= nPh(b, b.cfg.chain)) { b.chain = 0; b.cd = b.cfg.rest / a.spd } else b.cd = .35;
}
function runAct(b, a, dt) {
  const st = a.stages[a.si]; a.st += dt;
  if (st.face && !b.jump) b.face = P.x < b.x ? -1 : 1;
  if (st.tick) st.tick(b, a, dt);
  if (b.act !== a) return; // the tick ended the attack (wall bump, parry)
  if (a.def.tick) a.def.tick(b, a, dt);
  const h = a.def.hit;
  if (h && st.live && !a.hit) { // melee hitbox: live on the strike and follow-through frames only, one hit per swing
    const p = bFront(b, a.seq, stageFrame(st, a.st, a.spd), .8), hx = p.x - b.face * h.r * .35, hy = h.ground ? b.y - 10 : p.y;
    a.box = { x: hx, y: hy, r: h.r };
    if (!P.dead && P.z < (h.ground ? 12 : 40) && dist(hx, hy, P.x, P.y - 24) < h.r + 12) { const r = hurtPlayer(b.atk * h.dmg, b, h.kind); if (r) a.hit = 1; if (b.act !== a) return }
  } else a.box = null;
  if (a.st >= st.d / a.spd && !b.jump) {
    a.si++; a.st = 0;
    if (a.si >= a.stages.length) return endAct(b);
    enterStage(b, a);
  }
}
function enterPhase(b, n) {
  if (b.act) endAct(b, true); b.phase = n; b.mode = "phase"; b.modeT = 0; b.inv = true; b.chain = 0; b.cd = .6;
  hitstop(.25); snd("boss-roar", { rate: (b.roar || .8) * 1.1, vol: 1.3 }); shake(.8); flash(.35, b.col); slowmo(.6, .35); FX.zoom = .1;
  ring(b.x, b.y - b.h * .4, 20, 260, "#ffffff", .6, 7); bq(b, .15, () => ring(b.x, b.y - b.h * .4, 20, 350, "#ff7a5a", .6, 7));
  burst(b.x, b.y - b.h * .5, 30, [b.col, "#ff7a5a", "#ffffff"], 380, .7, 6); popText(b.x, b.y - b.h - 30, n === 2 ? "ENRAGED!" : "FURY!", "#ff7a5a", true);
  if (b.cfg.onPhase) b.cfg.onPhase(b, n);
}
function updBosses(dt) {
  updBFX(dt);
  if (DEV && DEV.god && mode === "game") me.hp = stats().mhp;
  for (const b of BOSSES) {
    if (b.state === "gone") continue;
    const c = b.cfg; b.flash -= dt; b.tellFlash -= dt; b.anim += dt; b.modeT += dt; b.clock += dt;
    for (let i = b.q.length - 1; i >= 0; i--) { const e = b.q[i]; if ((e.t -= dt) <= 0) { b.q.splice(i, 1); e.fn() } }
    if (b.state === "dying") {
      b.t -= dt; const k = 2.4 - b.t;
      if (k < .35 && Math.floor(k * 10) % 2 === 0) b.flash = .05; // three white flashes
      if (k > .3 && Math.random() < .3) explode(b.x + rand(-b.r, b.r), b.y - rand(0, b.h), rand(24, 50), 0, [b.col, b.col2, "#ffffff"], false);
      if (b.t <= 0) { b.state = "gone"; burst(b.x, b.y - b.h / 2, 40, [b.col, b.col2, "#ffffff"], 420, 1, 6); shake(.6); dropLoot(b.x, b.y, b.gold, b.xp); me.items.elixir++; if (activeBoss === b) activeBoss = null;
        const left = BOSSES.filter(x => !me.bosses[x.id]).length; me.title = left ? b.n.split(" ").pop() + " Slayer" : "Realm Savior";
        if (window.UI) { UI.banner("VICTORY", "#ffe27a", b.n + " defeated! +1 Elixir"); UI.music("victory"); setTimeout(() => UI.music(), 7000); UI.save(); if (!left) setTimeout(() => UI.banner("The Realm is Saved!", "#ffe27a", "All eight guardians have fallen"), 3500) } }
      continue;
    }
    const dp = dist(b.x, b.y, P.x, P.y);
    if (b.state === "sleep") { if (dp < 420 && !P.dead && !CINE) wake(b); continue }
    if (b.state === "intro") { awaken(b, dt); continue }
    if (dp > 1000 || P.dead) { if (!P.dead) toastMsg("The " + b.n + " lost interest…"); clearBossStuff(b); resetBoss(b); activeBoss = null; if (window.UI) UI.music(); continue }
    const want = 1 + c.phases.filter(v => b.hp < b.mhp * v).length;
    if (want > b.phase) { enterPhase(b, want); continue }
    if (b.mode === "phase") { if (b.modeT > 1.5) { b.mode = "idle"; b.inv = false } continue } // 1.5 s invulnerable roar
    if (b.jump) updJump(b, dt);
    if (b.stagger > 0) { b.stagger -= dt; b.mode = "stagger"; if (b.act) endAct(b, true); continue }
    if (b.mode === "stagger") b.mode = "idle";
    if (b.act) { runAct(b, b.act, dt); continue }
    b.face = P.x < b.x ? -1 : 1; b.moving = false;
    if (dp > c.keep + 30) { const a = Math.atan2(P.y - b.y, P.x - b.x), s = c.spd * (1 + .15 * (b.phase - 1)) * dt; moveEnt(b, Math.cos(a) * s, Math.sin(a) * s); b.moving = true }
    b.cd -= dt;
    if (b.cd <= 0) { const k = chooseAct(b, dp); if (k) startAct(b, k); else b.cd = .3 }
  }
}
function chooseAct(b, dp) {
  const L = Object.entries(b.cfg.atk).filter(([k, d]) => (d.ph || 1) <= b.phase && dp >= d.rng[0] && dp <= d.rng[1] && !(b.cds[k] > b.clock));
  const pool = L.length > 1 ? L.filter(([k]) => k !== b.lastK) : L; if (!pool.length) return null;
  let r = rand(0, pool.reduce((s, [, d]) => s + (d.w || 1), 0)); for (const [k, d] of pool) if ((r -= d.w || 1) <= 0) return k; return pool[0][0];
}
// Awakening cutscene (3.4 s): the camera pans to the dormant boss, the ground rumbles, it stirs (awaken frames),
// roars with a shockwave and its name card, the boss music starts and the fight begins.
function wake(b) {
  b.state = "intro"; b.t = 0; b.step = 0; activeBoss = b; CINE = { b, t: 0 }; P.iframes = 4;
  if (window.AUDIO) AUDIO.music(null, { fade: .6 }); snd("sand-rumble", { rate: .5, vol: 1.2 });
}
function awaken(b, dt) {
  b.t += dt; CINE.t = b.t; FX.trauma = Math.max(FX.trauma, b.t < 1.1 ? .18 : 0);
  if (b.jump) updJump(b, dt);
  if (b.t < 1.6 && Math.random() < .5) part({ x: b.x + rand(-b.r * 1.6, b.r * 1.6), y: b.y + rand(-6, 6), vx: rand(-20, 20), vy: -rand(30, 90), life: .7, size: pick([4, 6]), col: pick([b.col, "#6d5466", b.col2]) });
  if (b.t > 1.1 && b.step === 0) { b.step = 1; if (!b.cfg.noHop) bjump(b, b.x, b.y, .45, 40, null, true); snd("boss-slam", { rate: .55 }); shake(.4); burst(b.x, b.y, 18, [b.col, "#6d5466"], 200, .5, 6, 200) }
  if (b.t > 1.8 && b.step === 1) {
    b.step = 2; snd("boss-roar", { rate: b.roar || .8, vol: 1.5, vary: 0 }); snd("boss-slam", { rate: .4, vol: 1.2 }); snd("sand-rumble", { rate: .7, vol: 1 });
    shake(1); flash(.35, b.col2); FX.zoom = .14; hitstop(.08);
    ring(b.x, b.y - b.h * .4, 20, 300, "#ffffff", .7, 8); bq(b, .14, () => ring(b.x, b.y - b.h * .4, 20, 380, b.col2, .7, 6)); bq(b, .28, () => ring(b.x, b.y - b.h * .4, 20, 460, b.col2, .7, 4));
    burst(b.x, b.y - b.h * .5, 40, [b.col, b.col2, "#ffffff"], 420, .8, 6);
    const a = Math.atan2(P.y - b.y, P.x - b.x); moveEnt(P, Math.cos(a) * 40, Math.sin(a) * 40);
    if (window.UI) UI.bossCard(b);
  }
  if (b.t > 2.2 && b.step === 2) { b.step = 3; if (window.UI) UI.music("boss") }
  if (b.t > 3.4) { b.state = "fight"; CINE = null; P.iframes = .6; b.cd = .8; } // 0.8 s grace before the first attack
}

/* ---------- Drawing ---------- */
// Which sequence and frame the boss shows now.
function bossPose(b) {
  const c = b.cfg, ms = n => (c.ms && c.ms[n]) || 200, loop = (n, k) => [n, Math.floor(b.anim * 1000 / ms(n) * (k || 1)) % bCount(b.id, n)];
  if (b.state === "gone") return ["remains", 0];
  if (b.state === "dying") return ["death", Math.min(3, Math.floor((2.4 - b.t) / .4))];
  if (b.state === "sleep") return loop("dormant");
  if (b.state === "intro") return b.t < 1.1 ? loop("dormant", 3) : b.t < 1.8 ? ["awaken", Math.floor((b.t - 1.1) / .7 * 3)] : ["roar", 0];
  if (b.mode === "phase") return b.modeT < .5 ? ["phase", 0] : b.modeT < 1 ? ["phase", 1] : ["roar", 0];
  if (b.mode === "stagger" || b.stagger > 0) return ["stagger", Math.floor(b.anim / .22) % 2];
  if (b.act) return [b.act.seq, curFrame(b)];
  const enr = b.hp < b.mhp / 2 ? 1.2 : 1; // enraged bosses idle faster
  return b.moving ? loop("move", enr) : loop("idle", enr);
}
function drawBoss(b) {
  if (b.hide || (b.state === "sleep" || b.state === "gone") && dist(b.x, b.y, CAM.x, CAM.y) > 1400) return;
  const c = b.cfg, a = b.act, [seq, i] = bossPose(b), s = bScale(b, seq), lift = bLift(b), y = b.y - lift;
  if (b.state !== "gone") shadow(b.x, b.y, b.r * (1 - Math.min(.5, b.z / 300)), .3);
  if (a && a.stages[a.si].tell) {
    if (a.def.hit) { const p = bFront(b, a.seq, 2, .8), r = a.def.hit.r; cx.fillStyle = "rgba(255,90,90,.25)"; cx.beginPath(); cx.ellipse(p.x - b.face * r * .35, a.def.hit.ground ? b.y : b.y - 6, r, r * .6, 0, 0, 6.283); cx.fill() }
    if (a.k === "charge" && a.ang !== undefined) { cx.strokeStyle = "rgba(255,90,90,.4)"; cx.lineWidth = b.r * 1.4; cx.beginPath(); cx.moveTo(b.x, b.y - 10); cx.lineTo(b.x + Math.cos(a.ang) * 560, b.y - 10 + Math.sin(a.ang) * 560); cx.stroke() }
    if (a.k === "breath" && a.ang !== undefined) { const m = bFront(b, a.seq, 2, .95); cx.fillStyle = "rgba(255,110,60,.22)"; cx.beginPath(); cx.moveTo(m.x, m.y); cx.arc(m.x, m.y, 250, a.ang - .3, a.ang + .3); cx.fill() }
  }
  const sleeping = b.state === "sleep" || (b.state === "intro" && b.t < 1.1), white = b.flash > 0 || b.tellFlash > 0;
  const sq = b.state === "intro" && b.t < 1.1 ? Math.sin(T * 40) * .02 : 0;
  if (sleeping) { cx.save(); cx.filter = "brightness(.75) saturate(.8)" }
  const o = { sq, tint: white ? "#ffffff" : b.state === "fight" && b.hp < b.mhp / 2 ? "#ff3a3a" : null, tintA: white ? .85 : .18 + .08 * Math.sin(T * 6) };
  if (!drawBFrame(b.id, seq, i, b.x, y, s, b.face, o)) drawSpr(b.id, sleeping ? "idle" : "move", b.anim, b.x, y, b.face < 0, { white }); // atlas still loading: old placeholder sprite
  if (sleeping) cx.restore();
  if (b.state === "gone") return;
  if (b.stagger > 0) for (let k = 0; k < 4; k++) { const q = T * 5 + k * 1.57; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(b.x + Math.cos(q) * 30 - 3), Math.round(y - b.h - 10 + Math.sin(q) * 8), 6, 6) }
  if (sleeping && Math.floor(T * 2) % 2) { cx.font = "bold 18px 'Pixelify Sans',monospace"; cx.fillStyle = "#ffffff"; cx.textAlign = "center"; cx.fillText("z z", b.x + 40, y - b.h * .8) }
  if (DEV && DEV.box) drawBossBoxes(b, seq, i);
}
function drawBossBoxes(b, seq, i) { // dev: collision body (green), hurt circle (yellow), live melee hitbox (red), anchor and front point
  cx.lineWidth = 2; cx.strokeStyle = "#5aff8a"; cx.strokeRect(b.x - b.hw, b.y - b.hh, b.hw * 2, b.hh);
  cx.strokeStyle = "#ffe27a"; cx.beginPath(); cx.arc(b.x, b.y - b.h / 2, b.r, 0, 6.283); cx.stroke();
  if (b.act && b.act.box) { const h = b.act.box; cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(h.x, h.y, h.r, 0, 6.283); cx.stroke() }
  const p = bFront(b, seq, i); cx.fillStyle = "#ff4aff"; cx.fillRect(p.x - 3, p.y - 3, 6, 6);
  cx.fillStyle = "#5aff8a"; cx.fillRect(b.x - 6, b.y - 1, 12, 2); cx.fillRect(b.x - 1, b.y - 6, 2, 12);
  cx.font = "12px monospace"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText(`${seq} ${i}${b.act ? " st" + b.act.si : ""} ph${b.phase} ${Math.ceil(b.hp)}/${b.mhp}${b.inv ? " INV" : ""}`, b.x, b.y + 22);
  for (const p of PROJ) if (p.from === b) { cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.stroke() }
}

/* ---------- Dev tools: ?dev (selector, hitboxes, god mode) and ?bosslab (animation viewer) ---------- */
const DEV = /[?&](dev|bosslab)\b/.test(location.search) ? { box: true, god: false, lab: /bosslab/.test(location.search), li: 0, si: 0, flip: 1 } : null;
const BOSSDEV = { // also handy from the console
  go(id) { const b = BOSSES.find(x => x.id === id); if (!b || mode !== "game") return; delete me.bosses[id]; clearBossStuff(b); resetBoss(b); if (activeBoss === b) activeBoss = null; CINE = null;
    for (let r = 300; r < 700; r += 40) for (let q = 0; q < 6.28; q += .5) { const x = b.hx + Math.cos(q) * r, y = b.hy + Math.sin(q) * r * .7; if (walkable(x, y)) { P.x = x; P.y = y; CAM.x = x; CAM.y = y; return b } } },
  atk(k) { const b = activeBoss; if (b && b.state === "fight" && b.cfg.atk[k]) { if (b.act) endAct(b, true); b.stagger = 0; b.mode = "idle"; startAct(b, k) } },
  phase() { const b = activeBoss; if (b && b.state === "fight") { const t = b.cfg.phases[b.phase - 1]; if (t) b.hp = Math.min(b.hp, b.mhp * t - 1) } },
  kill() { const b = activeBoss; if (b && b.state === "fight") { b.hp = 1; b.inv = false; dealDmg(b, 99, { stop: 0 }) } }
};
if (DEV) {
  const p = document.createElement("div"); p.id = "bossdev";
  p.style.cssText = "position:fixed;right:6px;top:6px;z-index:50;background:rgba(20,14,36,.85);color:#fff;font:12px monospace;padding:6px;border-radius:6px;max-width:250px";
  p.innerHTML = "<b>Boss dev</b><br>" + BOSSES.map(b => `<button data-go="${b.id}">${b.n}</button>`).join("") + `<br><button data-k="box">hitboxes</button><button data-k="god">god</button><button data-k="lab">lab</button><button data-k="phase">phase+</button><button data-k="kill">kill</button><div id="bossdevAtk"></div>`;
  p.addEventListener("click", e => { const t = e.target; if (t.dataset.go) { BOSSDEV.go(t.dataset.go); t.blur() } const k = t.dataset.k; if (k === "box" || k === "god" || k === "lab") DEV[k] = !DEV[k]; if (k === "phase") BOSSDEV.phase(); if (k === "kill") BOSSDEV.kill(); if (t.dataset.a) BOSSDEV.atk(t.dataset.a); t.blur() });
  document.body.appendChild(p);
  const hide = document.createElement("style"); hide.textContent = "#title,#create,#intro{display:none!important}"; // the lab covers the whole canvas
  setInterval(() => { if (DEV.lab !== !!hide.parentNode) DEV.lab ? document.head.appendChild(hide) : hide.remove() }, 100);
  setInterval(() => { const b = activeBoss, el = document.getElementById("bossdevAtk"), s = b ? Object.keys(b.cfg.atk).map(k => `<button data-a="${k}">${k}</button>`).join("") : ""; if (el.dataset.s !== s) { el.dataset.s = s; el.innerHTML = s ? "attack: " + s : "" } }, 500);
  addEventListener("keydown", e => { if (!DEV.lab) return; const ids = Object.keys(BFILE), A = BATL[ids[DEV.li]], n = A ? Object.keys(A.j.seq).length : 1;
    if (e.code === "ArrowRight") DEV.li = (DEV.li + 1) % ids.length, DEV.si = 0; if (e.code === "ArrowLeft") DEV.li = (DEV.li + ids.length - 1) % ids.length, DEV.si = 0;
    if (e.code === "ArrowDown") DEV.si = (DEV.si + 1) % n; if (e.code === "ArrowUp") DEV.si = (DEV.si + n - 1) % n; if (e.code === "KeyM") DEV.flip *= -1; if (e.code.startsWith("Arrow")) e.preventDefault() });
}
// Lab: every sequence of one boss with frame indices, anchors (green), front points (pink), collision body and hurt circle,
// plus the selected sequence playing large on the right. Arrows pick boss / sequence, M mirrors.
function drawBossLab() {
  const ids = Object.keys(BFILE), id = ids[DEV.li], A = BATL[id], b = BOSSES.find(x => x.id === id), c = BCFG[id];
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#2a2a36"; cx.fillRect(0, 0, cv.width, cv.height);
  cx.font = "14px monospace"; cx.fillStyle = "#fff"; cx.textAlign = "left";
  cx.fillText(`BOSS LAB  ${b.n} (${id})  scale ${c.scale}  ←/→ boss  ↑/↓ sequence  M mirror`, 12, 20);
  if (!A) { cx.fillText("loading atlas…", 12, 44); return }
  const seqs = Object.entries(A.j.seq), cell = 92, cols = 6, k = .32, left = 12; let row = 0;
  seqs.forEach(([name, fr], si) => {
    const y0 = 34 + row * (cell + 4); if (y0 > cv.height) return;
    cx.fillStyle = si === DEV.si ? "#ffe27a" : "#aaa"; cx.fillText(name, left, y0 + 12);
    fr.forEach((f, j) => {
      const x0 = left + 110 + j * (cell + 4); cx.fillStyle = "#383848"; cx.fillRect(x0, y0, cell, cell);
      const fx = name.startsWith("fx-"), ax = x0 + cell / 2, ay = fx ? y0 + cell / 2 : y0 + cell - 10, sc = k * (name.startsWith("atk-") ? A.j.atkScale : 1);
      cx.save(); cx.imageSmoothingEnabled = false; cx.translate(ax, ay); cx.scale(DEV.flip, 1); cx.drawImage(A.im, f[0], f[1], f[2], f[3], f[4] * sc, f[5] * sc, f[2] * sc, f[3] * sc);
      if (!fx) { cx.fillStyle = "#ff4aff"; cx.fillRect(f[6] * sc - 2, f[7] * sc - 2, 4, 4) } cx.restore();
      cx.fillStyle = "#5aff8a"; cx.fillRect(ax - 4, ay, 9, 1); cx.fillRect(ax, ay - 4, 1, 9);
      cx.fillStyle = "#ddd"; cx.fillText(j, x0 + 3, y0 + 12);
    });
    row++;
  });
  // Big preview at world scale x2 with collision body, hurt circle and the attack hitbox radius.
  const [name, fr] = seqs[DEV.si], n = fr.length, i = Math.floor(T * 8) % n, f = fr[i], z = 2, s = c.scale * (name.startsWith("atk-") ? A.j.atkScale : 1) * z;
  const px = cv.width - 330, py = cv.height * .62; cx.fillStyle = "#383848"; cx.fillRect(px - 300, py - 400, 600, 520);
  cx.save(); cx.imageSmoothingEnabled = false; cx.translate(px, py); cx.scale(DEV.flip, 1); cx.drawImage(A.im, f[0], f[1], f[2], f[3], f[4] * s, f[5] * s, f[2] * s, f[3] * s); cx.restore();
  cx.lineWidth = 2; cx.strokeStyle = "#5aff8a"; cx.strokeRect(px - c.hw * z, py - c.hh * z, c.hw * 2 * z, c.hh * z);
  cx.strokeStyle = "#ffe27a"; cx.beginPath(); cx.arc(px, py - c.h / 2 * z, c.r * z, 0, 6.283); cx.stroke();
  const atk = c.atk[name.replace(/^atk-/, "")];
  if (atk && atk.hit) { const hx = px + DEV.flip * (f[6] * s * .8 - atk.hit.r * .35 * z), hy = atk.hit.ground ? py - 10 * z : py + f[7] * s; cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(hx, hy, atk.hit.r * z, 0, 6.283); cx.stroke() }
  cx.fillStyle = "#fff"; cx.fillText(`${name}  frame ${i}/${n - 1}  rect ${f.slice(0, 4).join(",")}  off ${f[4]},${f[5]}  front ${f[6]},${f[7]}`, px - 290, py + 110);
}
