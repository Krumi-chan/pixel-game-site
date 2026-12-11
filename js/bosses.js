/* Eternal Realms sprite bosses. One shared controller runs every boss body from per-boss config (BCFG); the Scarab Queen
   and Scarab King are two bodies in one fight. Every fight uses the loop Hollow Knight, Enter the Gungeon and Hyper Light
   Drifter bosses use:
     idle (deciding: the boss stands and watches, free hits) -> tell (0.4 s or more) -> attack -> recovery (free hits) -> idle
   A move may chain straight into another (next). Enough damage in a short time breaks poise: a 2 s stagger.
   Each boss has one signature mechanic, written next to its config.
   Art comes from the atlases made by tools/bosses/build.py. New moves name their own rows (atk-vent, atk-grab, ...); until
   that art exists BALIAS points each one at the closest existing row, so new art drops in by name with no code change.
   Effects (BFX) are visual only; damage comes from hitboxes, PROJ projectiles and HAZ hazards (js/game.js).
   Dev tools: play.html?dev shows a boss selector and hitboxes, play.html?bosslab opens the animation viewer.
   Uses js/engine.js, js/game.js and BOSSES / FOES / EDEF / makeFoe from js/foes.js. */

/* ---------- Atlases ---------- */
// scarabking: his own atlas (scarab-king, tools/bosses/grid-scarabking.json).
const BFILE = { golem: "cinder-golem", dragon: "inferno-dragon", boar: "thornback-boar", mushroom: "mushroom-king", scarab: "scarab-queen", scarabking: "scarab-king", sandworm: "dune-sandworm", wraith: "frost-wraith", yeti: "frost-yeti", boar2: "thornback-boar", boar3: "thornback-boar", wraithclone: "frost-wraith", ...NB.file, ...(typeof NB2 !== "undefined" ? NB2.file : {}) };
const BATL = {}; // id -> { j: frame data, im: atlas image }
const bLoad1 = (id, f, retry) => fetch(`assets/sprites/bosses/${f}.json`).then(r => { if (!r.ok) throw 0; return r.json() }).then(j => { const im = new Image(); im.onload = () => BATL[id] = { j, im, k: j.wpp ? j.wpp / ((BCFG[id] || {}).scale || 2) : 1 }; im.onerror = () => retry && setTimeout(() => bLoad1(id, f, 0), 2000); im.src = j.file }).catch(() => BPH[id] && f !== BPH[id][0] ? bLoad1(id, BPH[id][0], 1) : retry && setTimeout(() => bLoad1(id, f, 0), 2000));
// v2 art (tools/bosses/V2-SEQUENCES.md): an atlas with wpp (world px per art px, 1 in v2) is drawn at that density; every size in this
// code stays in the old units (art at the boss's scale), so k = wpp / scale shrinks frames to the same world size with twice the detail.
// A boss whose own atlas is not painted yet loads a placeholder (BPH: [atlas, CSS filter]) from another boss, tinted.
const BPH = { ...(typeof NB2 !== "undefined" ? NB2.ph : {}) };
const bK = id => (BATL[id] && BATL[id].k) || 1;
for (const [id, f] of Object.entries(BFILE)) bLoad1(id, f, 1); // a failed load (flaky network) is retried once
// Stand-in rows for moves whose art is not drawn yet (see the GPT art brief in the vault).
const BALIAS = {
  yeti: { "atk-roll": "atk-slide", "atk-lob": "atk-boulder", "atk-breath": "atk-icicle", "atk-wall": "atk-crack", "atk-dazed": "stagger" },
  dragon: { "atk-fireball": "atk-spit", "atk-stare": "atk-gust", "atk-nova": "atk-dive" },
  wraith: { "atk-cage": "atk-volley", "atk-decoy": "cast", "atk-upper": "atk-claw", "atk-drop": "atk-blink", "atk-fog": "atk-cage", "fx-fog": "fx-rune" },
};
BALIAS.mushroom = { "atk-spore": "atk-feast", "atk-plant": "atk-rally", "atk-hide": "atk-enrage", "fx-cap": "fx-sprout", "fx-sporebomb": "fx-spore-cloud" };
BALIAS.scarab = { "atk-dive": "atk-flit", "atk-swarm": "atk-eggs", "fx-swarm": "fx-sandwave" };
BALIAS.scarabking = { "atk-slam": "atk-horn", "atk-curl": "atk-zoom", "atk-stuck": "stagger", "atk-boomerang": "atk-horn", "atk-eboomerang": "atk-ehorn" };
BALIAS.sandworm = { "atk-breach": "atk-ambush", "atk-maw": "atk-gulp" };
BALIAS.boar = { "atk-scrape": "atk-charge", "atk-stuck": "stagger", "atk-flip": "stagger", "fx-piglet": "fx-dust" };
BALIAS.boar2 = BALIAS.boar3 = BALIAS.boar; BALIAS.wraithclone = BALIAS.wraith; // extra bodies share the art
Object.assign(BALIAS, NB.alias, typeof NB2 !== "undefined" ? NB2.alias : {});
const bRes = (id, seq) => { const A = BATL[id]; return !A || A.j.seq[seq] ? seq : (BALIAS[id] || {})[seq] || seq };
// A frame is [x, y, w, h, ox, oy, fx, fy]: atlas rect, top-left from the anchor, front point (fist, mouth, horn) from the anchor. Source px.
function bFrame(id, seq, i) { const A = BATL[id], s = A && A.j.seq[bRes(id, seq)]; return s ? s[clamp(i | 0, 0, s.length - 1)] : null }
const bCount = (id, seq) => { const A = BATL[id], s = A && A.j.seq[bRes(id, seq)]; return s ? s.length : 1 };
// Draw scale of a sequence: the boss scale times how much bigger or smaller that sheet was painted (sc per sequence, else atkScale for attack rows).
const seqK = (id, seq) => { const A = BATL[id]; if (!A || typeof seq !== "string") return 1; const r = bRes(id, seq); return (A.j.sc && A.j.sc[r]) || (r.startsWith("atk-") ? A.j.atkScale : 1) };
const bScale = (b, seq) => b.cfg.scale * seqK(b.id, seq);
const BTC = document.createElement("canvas"), BTX = BTC.getContext("2d"); BTC.width = BTC.height = 512;
// Draws one frame with its anchor at (x, y). The art faces right; face < 0 mirrors it. o: alpha, tint + tintA, sq, rot, filter.
function drawBFrame(id, seq, i, x, y, s, face, o = {}) {
  const A = BATL[id], f = bFrame(id, seq, i); if (!f) return false;
  cx.save(); cx.translate(Math.round(x), Math.round(y)); if (o.rot) cx.rotate(o.rot); if (face < 0) cx.scale(-1, 1); if (o.sq) cx.scale(1 + o.sq, 1 - o.sq);
  if (o.alpha !== undefined) cx.globalAlpha *= o.alpha;
  s *= A.k; const dx = f[4] * s, dy = f[5] * s, dw = f[2] * s, dh = f[3] * s;
  const ph = BPH[id] && A.j.file && A.j.file.includes(BPH[id][0]) ? BPH[id][1] : null; if (o.filter || ph) cx.filter = [ph, o.filter].filter(Boolean).join(" ");
  cx.drawImage(A.im, f[0], f[1], f[2], f[3], dx, dy, dw, dh); cx.filter = "none";
  if (o.tint) { // flat-colour silhouette of the frame (hit flash, tell flash, enrage tint)
    BTX.globalCompositeOperation = "copy"; BTX.drawImage(A.im, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    BTX.globalCompositeOperation = "source-in"; BTX.fillStyle = o.tint; BTX.fillRect(0, 0, f[2], f[3]);
    cx.globalAlpha *= o.tintA ?? 1; cx.drawImage(BTC, 0, 0, f[2], f[3], dx, dy, dw, dh);
  }
  cx.restore(); return true;
}

/* ---------- Visual effects (no gameplay) ---------- */
const BFX = []; // { id, seq, x, y, t, ms, life, loop, face, s, ground, rot, vx, vy, follow, owner, draw }
function bfx(b, seq, x, y, o = {}) {
  const e = Object.assign({ id: b.id, seq, x, y, t: 0, ms: 70, face: b.face, s: b.cfg.fxs || bScale(b, o.seq || seq), owner: b, vx: 0, vy: 0 }, o);
  if (e.life === undefined) e.life = bCount(b.id, seq) * e.ms / 1000; BFX.push(e); return e;
}
function updBFX(dt) { for (let i = BFX.length - 1; i >= 0; i--) { const e = BFX[i]; e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.follow) e.follow(e); if (e.t >= e.life) BFX.splice(i, 1) } }
function drawBFX(ground) {
  if (ground) drawBossGround();
  for (const e of BFX) if (!!e.ground === ground) {
    if (e.draw) { e.draw(e); continue } // code-drawn effects (falling icicles)
    const n = bCount(e.id, e.seq), k = Math.floor(e.t * 1000 / e.ms), i = e.frame ? e.frame(e) : e.loop ? k % n : Math.min(n - 1, k);
    drawBFrame(e.id, e.seq, i, e.x, e.y, e.s, e.face, { rot: e.rot, alpha: e.fade ? clamp((e.life - e.t) / e.fade, 0, 1) : 1 });
  }
}
// Projectiles and hazards made here carry bfx: { id, seq, ms, rot: "dir" | "spin", s }; game.js asks these to draw them.
// Colour language: a white ring means the shot can be parried, a purple ring means roll.
function drawProjBfx(p) {
  const f = p.bfx, n = bCount(f.id, f.seq), i = Math.floor(T * 1000 / (f.ms || 80)) % n;
  if (!p.mine && !p.lob && p.from && p.from.boss) { cx.strokeStyle = p.reflect ? "rgba(255,255,255,.6)" : "rgba(190,90,255,.9)"; cx.lineWidth = p.reflect ? 2 : 3; cx.beginPath(); cx.arc(0, 0, p.r + 5, 0, 6.283); cx.stroke() }
  const rot = f.rot === "dir" ? Math.atan2(p.vy, p.vx) : f.rot === "spin" ? T * 12 : 0;
  if (drawBFrame(f.id, f.seq, i, 0, 0, f.perR ? f.perR * p.r : f.s, f.rot === "dir" || p.vx >= 0 ? 1 : -1, { tint: p.mine ? "#ffe27a" : null, tintA: .45, rot })) return true;
  cx.fillStyle = p.mine ? "#ffe27a" : p.col || "#ffffff"; cx.beginPath(); cx.arc(0, 0, p.r, 0, 6.283); cx.fill(); // art not drawn yet
  cx.fillStyle = "rgba(255,255,255,.35)"; cx.beginPath(); cx.arc(-p.r * .3, -p.r * .3, p.r * .35, 0, 6.283); cx.fill(); return true;
}
function drawHazBfx(h) {
  const f = h.bfx; if (f.draw) { f.draw(h); return true }
  const n = bCount(f.id, f.seq), k = h.t / h.life;
  if (h.kind === "wave") { // the ring art matches the hitbox while it is small; past 1.1x it would turn into giant pixels, so the stroked ring takes over
    const i = Math.min(n - 1, Math.floor(k * n * 2)), fr = bFrame(f.id, f.seq, i), fw = fr && fr[2] * bK(f.id); if (!fr || 2 * h.r / fw > 1.1 / bK(f.id)) return false; return drawBFrame(f.id, f.seq, i, h.x, h.y, 2 * h.r / fw, 1) }
  if (h.kind === "pool") { const fr = bFrame(f.id, f.seq, 0); if (!fr) return false; const i = h.t < (h.delay || 0) ? 0 : f.end && h.life - h.t < .5 ? n - 1 : (f.hold ? f.hold[0] + Math.floor(T * 1000 / (f.ms || 110)) % (f.hold[1] - f.hold[0] + 1) : Math.floor(T * 1000 / (f.ms || 110)) % n); return drawBFrame(f.id, f.seq, i, h.x, h.y, 2 * h.r / (fr[2] * bK(f.id)) * (f.k || 1), 1, { alpha: Math.min(1, (h.life - h.t) * 2) }) }
  if (h.kind === "line") return drawBFrame(f.id, f.seq, Math.floor(T * 1000 / (f.ms || 90)) % n, h.px, h.py, f.s, Math.cos(h.ang) < 0 ? -1 : 1);
  return false;
}

/* ---------- Gameplay helpers ---------- */
const bLift = b => b.z + (b.cfg.hover ? b.cfg.hover + Math.sin(b.anim * 2.4) * 4 : 0);
// World point of a frame's front (rightmost reach), mirrored with the facing. k pulls it toward the body.
function bFront(b, seq, i, k = 1) { const f = bFrame(b.id, seq, i), s = bScale(b, seq) * bK(b.id); return f ? { x: b.x + b.face * f[6] * s * k, y: b.y - bLift(b) + f[7] * s } : { x: b.x + b.face * b.r, y: b.y - b.h * .5 } }
function curFrame(b) { const a = b.act; if (!a) return 0; const st = a.stages[a.si]; return stageFrame(st, a.st, a.spd) }
function stageFrame(st, t, spd) { if (!Array.isArray(st.f)) return st.f || 0; if (st.cyc) return st.f[Math.floor(t / st.cyc) % st.f.length]; return st.f[Math.min(st.f.length - 1, Math.floor(t * spd / st.d * st.f.length))] }
const bq = (b, delay, fn) => { const t = BT; b.q.push({ t: delay, fn: () => { const o = BT; BT = t; try { fn() } finally { BT = o } } }) }; // timed boss events (aimed at whom the boss was after when queued), dropped when the boss dies or resets
// Multiplayer (js/net.js): BT is the player this boss is after, set for each boss every frame; solo it is always the hero P.
// Aiming and chasing use BT. Hit checks always test the local hero P: each player's own game decides what hits them.
let BT = P;
const towardP = (b, x, y) => Math.atan2(BT.y - 24 - y, BT.x - x);
const angTo = (x, y) => Math.atan2(BT.y - y, BT.x - x); // along the ground
const angP = (x, y) => Math.atan2(P.y - y, P.x - x); // toward the local hero (pushes and throws)
// Everyone fighting boss b: this game's hero when close, plus (online) the other players in the same fight (js/net.js).
// Swarms, coffins, marks and pits pick from this list, so a boss answers every player in its arena, not just one.
function fighters(b) {
  const L = !P.dead && dist(P.x, P.y, b.x, b.y) < 1100 ? [P] : [];
  if (window.NET && NET.on) for (const p of NET.peers.values()) if (p.has && !p.dead && p.e === b.lead.id && dist(p.x, p.y, b.x, b.y) < 1100) L.push(p);
  return L.length ? L : [BT];
}
const anyFighter = b => pick(fighters(b));
// More players, harder boss: shorter rests and cooldowns (x max(0.6, 1 - 0.1 (n - 1))) and, from 3 players, extra targets for
// volleys and floor attacks (moves marked multi). Telegraphs never get shorter. Its HP grows too (the world server).
const crowd = b => window.NET && NET.on ? Math.max(fighters(b).length, NET.hunters[b.lead.id] || 1) : 1;
const restK = b => Math.max(.6, 1 - .1 * (crowd(b) - 1));
// Ground circles are drawn squashed (an ellipse r wide, 0.6 r tall), so the hit test uses the same ellipse: what you see is what hits.
function areaHit(b, x, y, r, mult, kind) { const f = () => { if (!P.dead && edist(x, y, P.x, P.y) < r + 8) { const h = hurtPlayer(b.atk * mult, { x, y, noJump: 1 }, kind || "area"); if (h) b.hitAt = b.clock; return h } }; const h = f(); if (!h && !LING && b.cfg.v2) linger(b, .22, f); return h } // v2: stays live 0.22 s
let LING = 0; // set while a lingering hit re-checks, so it does not start another
// Hits the hero inside a half-circle in front of the boss (sweeps, tail).
function arcHit(b, r, half, mult) { const fc = b.face, g = () => { const a = Math.atan2(P.y - b.y, P.x - b.x), f = fc > 0 ? 0 : Math.PI; if (!P.dead && dist(b.x, b.y, P.x, P.y) < r && Math.abs(angDiff(a, f)) < half) return hurtPlayer(b.atk * mult, b) }; const h = g(); if (!h && !LING && b.cfg.v2) linger(b, .2, g); return h }
const BCAP = 14; // at most this many shots and moving hazards per boss; extra ones are skipped so the screen stays readable
const bLoad = b => PROJ.reduce((n, p) => n + (p.from === b && !p.mine), 0) + HAZ.reduce((n, h) => n + (h.from === b && (h.kind === "wave" || h.kind === "line")), 0);
// Boss shot. Extra options read by bmove: arm (s it sits glowing before it flies), acc/vmin/vmax (speed change),
// curve (rad/s, for curveT s), home (turn rad/s toward the hero for homeT s), bounce (walls and screen edges), grow (max radius).
function bshot(b, seq, x, y, ang, sp, o = {}) {
  if (!o.force && bLoad(b) >= BCAP) return null;
  const p = Object.assign({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, ang, sp, t: 0, tgt: BT, move: bmove, kind: "bfx", r: 10, life: 3, dmg: b.atk, reflect: true, from: b, hits: new Set(), col: b.col2, bfx: { id: b.id, seq, ms: 80, rot: "dir", s: b.cfg.fxs || b.cfg.scale } }, o);
  if (o.bfx) p.bfx = Object.assign({ id: b.id, seq, ms: 80, s: b.cfg.fxs || bScale(b, (o.bfx && o.bfx.seq) || seq) }, o.bfx);
  if (p.arm) { p.life += p.arm; if (!o.noTg) telegraph(b, { shape: "line", x, y: y + 24, ang, len: Math.min(420, sp * .9), w: p.r * 2 + 10, t: p.arm, snd: 0, glint: 0, col: p.reflect === false ? "190,90,255" : TG_COL }) } // where it will fly
  glow(x, y, p.arm ? 34 : 22, b.cfg.wcol, Math.max(.15, p.arm || 0)); // every boss shot flashes where it starts
  PROJ.push(p); return p;
}
function bmove(p, dt) {
  if (p.mine) return; // reflected by a parry: plain flight
  p.t += dt;
  if (p.arm > 0) { p.arm -= dt; p.vx = Math.cos(p.ang) * 4; p.vy = Math.sin(p.ang) * 4; return } // crawls so the sprite still points the way it will fly
  if (p.acc) p.sp = clamp(p.sp + p.acc * dt, p.vmin || 0, p.vmax || 700);
  if (p.grow) p.r = Math.min(p.grow, p.r + 7 * dt);
  if (p.curve && p.t < (p.curveT || 9)) p.ang += p.curve * dt;
  if (p.home && p.t < p.homeT) p.ang += clamp(angDiff(Math.atan2(p.tgt.y - 24 - p.y, p.tgt.x - p.x), p.ang), -p.home * dt, p.home * dt);
  p.vx = Math.cos(p.ang) * p.sp; p.vy = Math.sin(p.ang) * p.sp;
  if (p.bounce > 0) {
    const [vx, vy, vw, vh] = camView(), wall = (x, y) => { const c = tileAt(Math.floor(x / TS), Math.floor((y + 20) / TS)); return c === "T" || c === "#" || x < vx + 8 || x > vx + vw - 8 || y < vy + 8 || y > vy + vh - 8 };
    let hit = 0; if (wall(p.x + p.vx * dt, p.y)) { p.ang = Math.PI - p.ang; hit = 1 } if (wall(p.x, p.y + p.vy * dt)) { p.ang = -p.ang; hit = 1 }
    if (hit) { p.bounce--; p.vx = Math.cos(p.ang) * p.sp; p.vy = Math.sin(p.ang) * p.sp; burst(p.x, p.y, 6, ["#ffffff", p.from.col2], 140, .25, 3) }
    p.ghost = p.bounce > 0;
  }
}
// Lobbed thing (eggs, quills, clods): flies in an arc, lands on (tx, ty), cannot be parried or hit mid-air.
function lobTo(b, sx, sy, tx, ty, ld, arc, seq, land, col, r = 34) { if (r) telegraph(b, { x: tx, y: ty, r, t: ld, snd: 0, glint: 0 }); PROJ.push({ lob: 1, sx, sy, tx, ty, lt: 0, ld, arc, x: sx, y: sy, vx: tx - sx, vy: 0, r: 9, kind: "bfx", life: 9, from: b, col: col || b.col2, hits: new Set(), bfx: { id: b.id, seq, ms: 80, rot: "spin", s: bScale(b, seq) }, land }) }
// Where the hero will be in t s (k: how much of that lead to trust), with j px of jitter.
const ahead = (t, k = 1, j = 0) => ({ x: BT.x + BT.vx * t * k + rand(-j, j), y: BT.y + BT.vy * t * k + rand(-j, j) });
// Aim from (x, y) at where the hero will be when a shot of speed sp gets there; trusts 40-100 % of the lead, so it is never exact.
function leadAng(x, y, sp, k) { const q = ahead(dist(x, y, BT.x, BT.y - 24) / sp, k ?? rand(.4, 1)); return Math.atan2(q.y - 24 - y, q.x - x) }
// A wave born with the impact that just hit the hero cannot hit again (one landing = one hit).
function bwave(b, x, y, seq, o = {}) { const h = Object.assign({ kind: "wave", x, y, r: 12, sp: 300, w: 22, life: 1.3, t: 0, dmg: b.atk * .8, col: b.cfg.wcol, from: b, bfx: { id: b.id, seq }, hit: b.hitAt !== undefined && b.clock - b.hitAt < .05 }, o); HAZ.push(h); return h }
function bmark(b, x, y, r, life, done, col) { const h = { kind: "mark", shape: "circle", x, y, r, life, t: 0, col: /190,\s*90,\s*255/.test(col) ? "190,90,255" : TG_COL, from: b, done, glint: 1, bfx: { draw: drawTelegraph } }; HAZ.push(h); if (T - (telegraph.last || -9) > .12) { telegraph.last = T; snd("telegraph", { vol: .55 }) } return h } // a telegraph (js/worldboss.js) with an effect when it ends
function bpool(b, x, y, seq, r, life, dmg, o = {}) { const h = Object.assign({ kind: "pool", x, y, r, life, t: 0, tick: o.delay || 0, dmg, fill: "rgba(0,0,0,0)", cols: o.cols || ["#ffffff"], from: b, bfx: Object.assign({ id: b.id, seq }, o.fx) }, o); HAZ.push(h); return h }
function bline(b, x, y, ang, seq, o = {}) { const h = Object.assign({ kind: "line", x, y, ang, d: 0, sp: 300, len: 110, life: 2.2, t: 0, dmg: b.atk * .8, cols: ["#f1d3a0", "#d9b07a"], fill: "rgba(0,0,0,0)", from: b, bfx: { id: b.id, seq, s: b.cfg.fxs || bScale(b, seq) } }, o); HAZ.push(h); return h }
// A minion that belongs to boss b (cleared with it). Returns the foe, or null when b already has max of that type.
function bspawn(b, type, x, y, max, seq) {
  if (FOES.filter(e => e.minion === b && e.type === type && !e.dead).length >= max || !walkable(x, y)) return null;
  const m = makeFoe(type, x, y); m.minion = b; FOES.push(m); if (seq) bfx(b, seq, x, y - 10, { ms: 90, ground: true }); burst(x, y - 10, 8, ["#ffffff", b.col2], 140, .35, 4); return m;
}
const myFoes = (b, type) => FOES.filter(e => e.minion === b && e.type === type && !e.dead);
// Jump in code: the sprite rises by z, the shadow and a red ring mark the landing spot.
function bjump(b, tx, ty, dur, hgt, onLand, noMark) { b.jump = { sx: b.x, sy: b.y, tx, ty, t: 0, dur, hgt, onLand }; if (!noMark) bmark(b, tx, ty, b.r * 1.4, dur) }
function updJump(b, dt) {
  const j = b.jump; j.t += dt; const k = Math.min(1, j.t / j.dur);
  moveEnt(b, lerp(j.sx, j.tx, k) - b.x, lerp(j.sy, j.ty, k) - b.y); b.z = Math.sin(Math.PI * k) * j.hgt;
  if (k >= 1) { b.z = 0; b.jump = null; j.onLand && j.onLand() }
}
function groundFront(b, a, i, k) { const p = bFront(b, a.seq, i ?? 2, k ?? .8); return { x: p.x, y: b.y + 6 } }
// A walkable spot r0-r1 px from (x, y), or null.
function spotNear(x, y, r0, r1) { for (let i = 0; i < 14; i++) { const q = rand(0, 6.283), r = rand(r0, r1), tx = x + Math.cos(q) * r, ty = y + Math.sin(q) * r * .75; if (walkable(tx, ty)) return { x: tx, y: ty } } return null }
// Standard attack: c1 anticipation, c2 held telegraph, c3 strike, c4 follow-through, c5-6 vulnerable recovery.
const std = (t1, t2, s, f, r) => [{ f: 0, d: t1, tell: 1, face: 1, ev: "tell" }, { f: 1, d: t2, tell: 1, face: 1, ev: "hold" }, { f: 2, d: s, live: 1, ev: "strike" }, { f: 3, d: f, live: 1, ev: "follow" }, { f: [4, 5], d: r, rec: 1, ev: "recover" }];
// Body "cast" row (c5 charge, c6 release) for spells that have no attack row of their own.
const castSt = (t, s, r) => [{ f: 0, d: t * .5, tell: 1, face: 1, ev: "tell" }, { f: 0, d: t * .5, tell: 1, face: 1, ev: "hold" }, { f: 1, d: s, ev: "strike" }, { f: [1, 0], d: r, rec: 1, ev: "recover" }];
const leapSt = air => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .4, tell: 1, face: 1, ev: "hold" }, { f: 2, d: air, ev: "strike" }, { f: 3, d: .2 }, { f: [4, 5], d: 1.0, rec: 1 }];
const bounceSt = (n, k = 1) => { const s = [{ f: 0, d: .3, tell: 1, face: 1 }, { f: 1, d: .3, tell: 1, face: 1 }]; for (let i = 0; i < n; i++) s.push({ f: 2, d: .55 * k, ev: "hop" }, { f: 3, d: .14 }); s.push({ f: [4, 5], d: .9, rec: 1 }); return s };
// Run in a line (charge, slide, zoom): tell 1, aim + lane (red strip), run, recovery.
const runSt = (aimD, runD, rec) => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: aimD, tell: 1, face: 1, ev: "aim" }, { f: [2, 3], cyc: .08, d: runD, ev: "strike", tick: (b, a, dt) => a.def.run(b, a, dt) }, { f: [4, 5], d: rec, rec: 1, ev: "recover" }];
// A heavy landing: a beat of hitstop, a camera punch, a dust ring and rock chunks thrown up (no chunks in reduced effects).
function bImpact(b, x, y, k = 1, cols = [b.col, "#6d5466", b.col2]) {
  hitstop(.04 * k); shake(.35 * k); FX.zoom = Math.max(FX.zoom, .04 * k); ring(x, y - 6, 16, 90 * k, "#fff0dc", .35, 5);
  if (lowFx()) return; for (let i = 0; i < 10 * k; i++) { const q = rand(Math.PI * 1.1, Math.PI * 1.9), v = rand(140, 280) * k; part({ x: x + rand(-24, 24), y: y - 6, vx: Math.cos(q) * v, vy: Math.sin(q) * v, g: 900, life: rand(.45, .75), size: pick([4, 6, 8]), col: pick(cols) }) }
}
const fxFront = (b, a, seq, o) => { const p = bFront(b, a.seq, 2, .85); bfx(b, seq, p.x, p.y, Object.assign({ ms: 55 }, o)) };
// Red ground decal for the rest of the telegraph.
const tele = (b, a, x, y, r) => { const left = a.stages.slice(a.si).filter(s => s.tell).reduce((s, q) => s + q.d, 0) / a.spd * a.tellK; bmark(b, x, y, r, Math.max(.2, left)) };
const nPh = (b, list) => list[Math.min(list.length, b.phase) - 1];
// Ring of n shots with a random start angle.
function ringShot(b, seq, x, y, n, sp, o) { const q = rand(0, 6.283); for (let i = 0; i < n; i++) bshot(b, seq, x, y, q + i / n * 6.283, sp, o) }
function jumpStage(b, a, i) { a.si = i; a.st = 0; if (i >= a.stages.length) return endAct(b); enterStage(b, a) }
// Aim a run at where the hero is heading; the lane is drawn as a red strip during the tell.
function aimLane(b, a, len, tgt) { const q = tgt || ahead(.35, rand(.3, 1)); a.ang = Math.atan2(q.y - b.y, q.x - b.x); a.lane = len; a.lx = b.x; a.ly = b.y; a.hit = 0; b.face = Math.cos(a.ang) < 0 ? -1 : 1 }
// One step of a straight run. Returns "wall" when it bumps the level. Contact hurts once per run.
function runStep(b, a, dt, sp, mult, dust) {
  const bump = moveEnt(b, Math.cos(a.ang) * sp * dt, Math.sin(a.ang) * sp * dt);
  if ((a.dust = (a.dust || 0) - dt) <= 0) { a.dust = .1; part({ x: b.x - Math.cos(a.ang) * b.r * .8, y: b.y - 6, vx: rand(-30, 30), vy: -rand(20, 60), life: .45, size: 7, col: pick(dust), a: .8 }) }
  if (!a.hit && dist(b.x, b.y, P.x, P.y) < b.r + 16) { const r = hurtPlayer(b.atk * mult, b); if (r) a.hit = 1; if (r === "parry") return "parry" }
  return bump ? "wall" : null;
}

/* ---------- Holding the hero (dragon grab, worm quicksand) ----------
   P.pin runs at the top of updPlayer: while it returns true the hero has no control. need: attack/roll taps that break free. */
function pinHero(b, o) { P.pinS = Object.assign({ b, t: 0, mash: 0, need: 0, dur: 1 }, o); P.pin = pinTick; P.vx = P.vy = 0; P.atkT = 0; P.dash = 0; P.fireCh = -1; P.bowCh = -1 }
function pinTick(dt) {
  const s = P.pinS; if (!s || P.dead || s.b.state !== "fight") { freeHero(); return false }
  s.t += dt; P.vx = P.vy = 0;
  if (s.need && (actTap("attack") || MOUSE.lp || actTap("dash") || actTap("jump"))) { s.mash++; P.sq = .25; burst(P.x, P.y - 30, 5, ["#ffffff", "#ffe27a"], 160, .25, 3); snd("swing", { rate: 1.7, vol: .35 }) }
  if (s.hold) s.hold(s, dt);
  if (s.need && s.mash >= s.need) { freeHero(); popText(P.x, P.y - 80, "BROKE FREE!", "#ffe27a", true); P.iframes = .7; if (s.escape) s.escape(s); return false }
  if (s.t >= s.dur) { freeHero(); if (s.done) s.done(s); return false }
  return true;
}
function freeHero() { P.pin = null; P.pinS = null }
// Big hit from a hold: no parry, lands even through the i-frames the hold left.
function holdHit(b, mult) { P.iframes = 0; return hurtPlayer(b.atk * mult, { x: b.x, y: b.y, noJump: 1 }, "unparryable") }
function tossHero(ang, d, up) { moveEnt(P, Math.cos(ang) * d, Math.sin(ang) * d); P.z = .1; P.vz = up || 260 }

const calm = b => !b.enraged; // Boar: an enraged boar only charges

/* ---------- Per-boss config ----------
   All numbers are starting values for playtesting. scale: world px per source px. r: hurt radius, h: height for hit
   sparks, hw/hh: collision body. idle: seconds it stands deciding, per phase. pace: speed of everything it does
   (+15 % per phase). poise: share of max HP that, dealt quickly, staggers it.
   Attack t: [anticipation, held tell, strike, follow-through, recovery] in seconds; rng: [min, max] distance to pick it;
   cd: own cooldown; w: weight; ph / until: first / last phase it appears in; can(b): extra condition; next(b, a): the move
   that follows with no idle (combos); quick: exempt from the 0.4 s minimum tell; hit: melee hitbox around the front point. */
const BCFG = {
  // Cinder Golem v2 (Design/Boss-Movesets-v2.md 3.1): the tutorial boss that teaches reading, parrying and punishing.
  // v2 fight rules (js/game.js bossV2): jumping clears only low shockwaves, only white projectiles are parried by a swing,
  // 0.45 s of i-frames after a hit, heavy hits stagger the hero 0.15 s, and a full dash chain refills in 0.8 s.
  // Hits last 0.25-0.35 s (longer than one dash), aims track until 0.2 s before the hit, and the big moves have two fixed timings.
  // Signature: COOLING CORE. Rock armour halves damage; a white ember parried back into it (or a parry) cools the core to
  // brittle grey stone for 4 s: double damage. LEG BREAK: hits during its recoveries crack its legs; 7 of them topple it for 3 s,
  // core exposed (double damage). Enraged: MOLTEN CORE (armour gone, lava trail, meteors, every fist sends a low shockwave).
  golem: {
    v2: 1, scale: 2, r: 56, h: 118, wcol: "rgba(255,170,90,.9)", hw: 30, hh: 12, spd: 70, phases: [.5], pace: 1.15, idle: [.9, .6], poise: .2,
    ms: { dormant: 700, idle: 230, move: 170, cool: 260 }, enrageSeq: "atk-core", punish: ["fist", "vent"],
    dmgMul: (b, o) => {
      if (!o.peek && !o.refl && b.act && b.act.stages[b.act.si].rec && b.act.k !== "topple" && T - (b.legAt || 0) > .15) { b.legAt = T; if (++b.leg >= 7) b.toppleReq = 1 } // leg break: hits in its recoveries
      if (b.enraged) return b.crackT > 0 ? 1.5 : 1; if (o.refl) { crackArmour(b); return .5 } if (b.crackT > 0) return 2;
      if (!o.peek && b.clangT <= 0) { b.clangT = .3; sparks(b.x, b.y - b.h * .5, 6, ["#c8b8c8", "#ffffff"], 220); snd("parry", { rate: 2.2, vol: .3 }) } return .5 },
    onParried: b => { if (!b.enraged) crackArmour(b) },
    onEnrage: b => { b.crackT = 0; toastMsg("MOLTEN CORE: the Golem's armour melts away!"); burst(b.x, b.y - b.h * .5, 30, ["#ffd27a", "#ff7a3a", "#6d5466"], 320, .6, 7) },
    onDie: b => { bfx(b, "fx-soul", b.x, b.y - 70, { ms: 140, s: 1.6 }) }, // soul light rises from the rubble
    pose: b => b.crackT > 0 && !b.enraged && !b.moving && BATL.golem && BATL.golem.j.seq.cool ? ["cool", Math.floor(b.anim * 1000 / 260) % bCount("golem", "cool")] : null,
    always: (b, dt) => {
      b.cfg.filter = b.enraged && b.act ? "brightness(.72) saturate(1.4)" : undefined; // enraged: the 12-frame attack rows darken to match the scorched enraged art
      b.leg ||= 0; if (b.toppleReq && b.state === "fight" && b.mode !== "phase") { b.toppleReq = 0; b.leg = 0; if (b.act) endAct(b, true); b.stagger = 0; startAct(b, "topple") }
      if (b.enraged && b.state === "fight" && b.mode !== "phase" && (b.metT = (b.metT ?? 1.5) - dt) <= 0) { b.metT = rand(2.2, 3) / Math.min(2, crowd(b)); const f = anyFighter(b), q = spotNear(f.x + (f.vx || 0) * .5, f.y + (f.vy || 0) * .5, 0, 90); if (q) golemMeteor(b, q.x, q.y) } // molten core: rocks rain on the fighters
      if (b.enraged && b.state === "fight" && b.mode !== "phase") { if (Math.random() < .5) part({ x: b.x + rand(-b.r, b.r) * .6, y: b.y - rand(20, b.h), vy: -rand(40, 90), life: .5, size: 4, col: pick(["#ffd27a", "#ff8a3a"]), add: 1 });
        if (dist(b.x, b.y, b.trailX ?? 0, b.trailY ?? 0) > 70) { b.trailX = b.x; b.trailY = b.y; bpool(b, b.x, b.y, null, 34, 4, b.atk * .3, { fill: "rgba(255,110,40,.5)", cols: ["#ffb86a", "#ff5a2a"], bfx: null, lava: 1 }) } } // lava trail
      if (b.crackT > 0 && (b.crackT -= dt) <= 0 && !b.enraged) { popText(b.x, b.y - b.h - 20, "CORE HEATS UP", "#ffb86a", true); snd("boss-slam", { rate: 1.6, vol: .4 }); burst(b.x, b.y - b.h * .5, 14, ["#ffb86a", "#ff7a3a"], 200, .5, 6) }
    },
    atk: {
      // Magma fist: the line tracks you until 0.2 s before the slam. The fist stays buried while a lava crack glows along the
      // line, then erupts (live 0.3 s). Phase 2: three lines, and steam jets burst along them 0.6 s after the lava.
      fist: { seq: "atk-fist", eseq: "atk-fist", stages: () => std12(.42, .38, .1, .22, 1.25), rng: [0, 170], cd: 2, w: 3, hit: { r: 60, dmg: 1.1 },
        next: b => b.phase > 1 && Math.random() < .4 ? pick(["vent", "slam3"]) : null,
        tg: (b, a) => { const p = groundFront(b, a, 7); return (b.phase > 1 ? [-.38, 0, .38] : [0]).map(o => ({ shape: "line", x: p.x, y: p.y, ang: angTo(p.x, p.y) + o, len: 470, w: 34, more: .1, at: h => { if (h.life - h.t > .2 + (h.more || 0)) h.ang = angTo(h.x, h.y) + o; if (!o) a.fa = h.ang } })) },
        strike: (b, a) => { snd("swing-heavy", { rate: .6 }); const p = groundFront(b, a, 7), q = a.fa ?? angTo(p.x, p.y); bImpact(b, p.x, p.y, 1); bfx(b, "fx-splash", p.x, p.y - 30, { ms: 60, s: 1.2 });
          if (b.enraged) bwave(b, p.x, p.y, "fx-shockwave", { sp: 320, low: 1 });
          for (const o of b.phase > 1 ? [-.38, 0, .38] : [0]) lavaCrack(b, p.x, p.y, q + o, 430, b.phase > 1) } },
      // Double slam (phase 2): left fist, right fist, then both. The last beat has two timings; the held one glints twice and rumbles.
      slam3: { seq: "atk-slam3", ph: 2, rng: [0, 190], cd: 5, w: 3, stages: (b, a) => { a.held = Math.random() < .45; return [
          { f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .12, ev: "beat" }, { f: 2, d: .34, face: 1, ev: "raise" }, { f: 3, d: .12, ev: "beat" },
          { f: 4, d: a.held ? .85 : .48, face: 1, ev: "raise3" }, { f: 5, d: .12 }, { f: 6, d: .08, ev: "beat3" }, { f: [7, 8], d: .35 }, { f: 9, d: .15 }, { f: [10, 11], d: 1.3, rec: 1 }] },
        tell: (b, a) => { a.side = -1; slamMark(b, a, .4 / a.spd * a.tellK) }, raise: (b, a) => { a.side = 1; slamMark(b, a, .34 / a.spd) },
        beat: (b, a) => { const p = slamSpot(b, a); bImpact(b, p.x, p.y, .7); bfx(b, "fx-burst", p.x, p.y - 10, { ms: 55 }); linger(b, .25, () => areaHit(b, p.x, p.y, 62, .8)) },
        raise3: (b, a) => { const d = a.stages[a.si].d / a.spd; a.side = 0; a.p3 = { x: b.x + b.face * 80, y: b.y }; telegraph(b, { x: a.p3.x, y: a.p3.y, r: 110, t: d + .2 }); snd(a.held ? "boss-roar" : "boss-slam", { rate: a.held ? .6 : 1.8, vol: .5 }); if (a.held) bq(b, d * .45, () => { b.glint = .12; snd("telegraph", { rate: .7, vol: .6 }) }) },
        beat3: (b, a) => { const p = a.p3; snd("boss-slam", { rate: .7 }); bImpact(b, p.x, p.y, 1.4); bfx(b, "fx-splash", p.x, p.y - 30, { ms: 60, s: 1.5 }); bfx(b, "fx-impact", p.x, p.y, { ms: 70, s: 1.3, ground: true });
          linger(b, .3, () => areaHit(b, p.x, p.y, 110, 1.5)); bwave(b, p.x, p.y, "fx-shockwave", { sp: 300, low: 1, dmg: b.atk * .7 }) } },
      // Ember lob: three slow embers (five in phase 2). Only the white one can be parried; it cools the core. The rest are purple.
      ember: { seq: "atk-ember", eseq: "atk-ember", stages: () => std12(.36, .36, .12, .2, 1.0), rng: [130, 620], cd: 3, w: 3, multi: 1,
        tg: (b, a) => { const s = bFront(b, a.seq, 6, .6), n = nPh(b, [3, 5]), w = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => ({ shape: "line", x: s.x, y: s.y + 24, ang: 0, len: 460, w: 26, snd: 0, col: i === w ? "255,255,255" : "190,90,255", at: h => { if (h.life - h.t > .2) { h.ang = leadAng(s.x, s.y, 220, .5) + (i - (n - 1) / 2) * .3; if (i === w) a.ea = leadAng(s.x, s.y, 220, .5) } } })) },
        strike: (b, a) => { const s = bFront(b, a.seq, 6, .6), base = a.ea ?? leadAng(s.x, s.y, 220, .5); snd("fireball-cast", { rate: .7 });
          const n = nPh(b, [3, 5]), w = Math.floor(n / 2); for (let i = 0; i < n; i++) bq(b, i * .16, () => bshot(b, "fx-glob", s.x, s.y, base + (i - (n - 1) / 2) * .3, 220, { r: 12, dmgMult: 1.6, life: 3.5, reflect: i === w, bfx: { rot: "dir", s: 1.4 } })) } },
      // Steam vent: the disc fills, then two blasts 0.25 s apart (each live 0.2 s): one dash in place is not enough.
      vent: { seq: "atk-vent", stages: () => std12(.45, .45, .12, .3, 1.0), rng: [0, 170], cd: 4, w: 2, tell: b => { tele(b, b.act, b.x, b.y, 125); snd("fire-breath", { rate: .5, vol: .5 }) },
        hold: b => { for (const o of [-1, 1]) bfx(b, "fx-steamjet", b.x + o * b.r * .55, b.y - 70, { ms: 70, s: .8 }) },
        strike: b => { shake(.5); snd("fireball-explode", { rate: .7, vol: .8 });
          for (const k of [0, 1]) bq(b, k * .25, () => { linger(b, .2, () => areaHit(b, b.x, b.y, 125, k ? .7 : 1.1)); bfx(b, "fx-steamring", b.x, b.y - 10, { ms: 60, s: 2.3, ground: true }); ring(b.x, b.y - 30, 20, 160, "#fff2e0", .4, 8) });
          if (b.phase > 1) bq(b, .5, () => bwave(b, b.x, b.y, "fx-shockwave", { sp: 280, low: 1 })) } },
      // Magma rows (phase 2): rows of eruptions march out from it, each with a gap; read the floor and step into the gap.
      erupt: { seq: "atk-meteor", ph: 2, stages: () => std12(.4, .35, .1, .4, 1.4), rng: [0, 520], cd: 8, w: 2, multi: 1, tg: b => ({ x: b.x, y: b.y, r: 100, glint: 0 }), strike: b => magmaRows(b) },
      // Pinball roll (phase 2): the lane tracks you until 0.15 s before it rolls; it bounces off walls twice, then sits dazed.
      roll: { seq: "atk-roll", ph: 2, rng: [150, 700], cd: 6, w: 2, stages: () => [{ f: [0, 1, 2], d: .36, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .5, tell: 1, ev: "aim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > .15) aimLane(b, a, 500, BT) } }, { f: [6, 7, 8, 9], cyc: .09, d: 3, ev: "strike", tick: rollTick }, { f: 10, d: 1.3, rec: 1, ev: "stuck" }, { f: 11, d: .3, rec: 1 }],
        aim: (b, a) => aimLane(b, a, 500, BT), strike: () => snd("boss-roar", { rate: 1.5, vol: .4 }), stuck: b => { b.rot = 0; bfx(b, "fx-dust", b.x, b.y - 20, { ms: 80, s: 2 }); popText(b.x, b.y - b.h - 20, "DAZED!", "#ffe27a", true) } },
      // Meteor call (phase 2): arms to the sky, rocks land on growing shadows; the last shadow follows you until 0.25 s before it lands.
      meteor: { seq: "atk-meteor", ph: 2, stages: () => std12(.45, .45, .12, .5, 1.1), rng: [0, 900], cd: 9, w: 2, multi: 1,
        strike: b => { snd("boss-roar", { rate: .8, vol: .7 }); const n = b.enraged ? 7 : 5;
          for (let i = 0; i < n; i++) bq(b, i * .17, () => { const last = i === n - 1, q = last ? { x: BT.x, y: BT.y } : spotNear(BT.x, BT.y, 70, 230); if (q) golemMeteor(b, q.x, q.y, last) }) } },
      // Leg break (not picked: forced by its leg damage). Falls on its face, core exposed for double damage, then gets up.
      topple: { seq: "atk-topple", rng: [0, 0], can: () => false, cd: 0, w: 0, stages: () => [{ f: [0, 1, 2, 3], d: .6, ev: "fall" }, { f: [4, 5], cyc: .2, d: .4 }, { seq: "atk-down", f: [0, 1, 2], cyc: .18, d: 2.4, rec: 1 }, { seq: "atk-down", f: [3, 4, 5], d: .9, rec: 1, ev: "rise" }],
        fall: b => { popText(b.x, b.y - b.h - 20, "LEGS BROKEN! CORE EXPOSED", "#ffe27a", true); shake(.6); snd("boss-slam", { rate: .7 }); b.crackT = 3.6; bq(b, .6, () => bImpact(b, b.x + b.face * 50, b.y, 1.2)) },
        rise: b => { b.crackT = Math.min(b.crackT, .1) } }
    }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.2), Lv 15 showcase. Signature: FURNACE HEAT. Every fire move heats the chest furnace (it
  // glows brighter; HEAT 50 / FULL pop up). At full heat in phase 3 it flies up for SUPERNOVA: a 3-2-1 countdown, then the whole
  // arena burns. Dashing does not help: only cover behind a cooled obsidian rock does (three fall as it rises, and every fireball
  // you parry back into it vents heat, staggers it and cools into another rock).
  //   Breath fan, then beam: the fan's fire stays on the floor 2 s, then a thin beam fires along a line that follows you late.
  //   Grab leap: the shadow follows until 0.2 s before it lands; a miss leaves it open 1.5 s. Tail spin (enraged: twice).
  //   Phase 2: triple fireball (the 3rd is white: parry it), furnace stare (a front cone: SCORCHED, burning 4 s), ember trail.
  //   Phase 3: sky dive x3 (each lane follows you until 0.4 s before the dive), supernova.
  //   Anti-air weapons hit it 50 % harder while it is in the air.
  dragon: {
    scale: 2, r: 60, h: 150, wcol: "rgba(255,170,110,.9)", hw: 38, hh: 14, spd: 78, phases: [.66, .33], pace: 1.3, idle: [.9, .75, .6], poise: .14,
    ms: { dormant: 650, idle: 200, move: 140 }, enrageSeq: "atk-transform", punish: ["tail", "beam"], // true-pixel art (tools/bosses/grid-dragon.json)
    vs: { "anti-air": b => b.z > 20 || (b.act && b.act.k === "dive") ? 1.5 : 1 },
    dmgMul: (b, o) => { if (o.refl) { if (!o.peek) dragonVent(b); return .6 } return 1 }, // its own fire barely burns it, but a returned fireball vents the furnace
    always: (b, dt) => dragonHeat(b, dt),
    atk: {
      grab: { seq: "atk-grab", rng: [120, 650], cd: 4.5, w: 3, held: 0, stages: () => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "grabUp" }, { f: 2, d: 1.2, ev: "strike", tick: grabAir }, { f: 3, d: .15, ev: "grabLand" }, { f: 3, d: 9, ev: "grabHold", tick: grabHoldTick }, { f: [4, 5], d: 1.1, rec: 1 }] },
      // Breath fan: the cone swings across; the fire it leaves on the floor burns 2 s. Then the beam.
      sweep: { seq: "atk-sweep", eseq: "atk-esweep", rng: [0, 340], cd: 4, w: 3, next: b => b.phase > 1 || Math.random() < .5 ? "beam" : null, stages: () => [{ f: 0, d: .5, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .35, tell: 1, ev: "hold" }, { f: 2, d: 1.1, ev: "strike", tick: sweepTick }, { f: 3, d: .2 }, { f: [4, 5], d: 1.0, rec: 1 }],
        tell: (b, a) => { const m = bFront(b, a.seq, 2), base = b.face > 0 ? 0 : Math.PI; a.dir = pick([-1, 1]); a.a0 = base + clamp(angDiff(towardP(b, m.x, m.y), base), -.6, .6) - a.dir * .8; a.a1 = a.a0 + a.dir * 1.6; a.ang = a.a0; a.cone = 1; snd("fire-breath", { rate: .6, vol: .4 }) },
        strike: b => { snd("fire-breath", { vol: 1.2 }); heatUp(b, 20) } },
      // Beam: a thin fire beam along a line that follows you until 0.2 s before it fires (live 0.35 s).
      beam: { seq: "atk-sweep", rng: [0, 0], can: () => false, cd: 2, w: 0, stages: (b, a) => stdA(b, a, .3, .3, .1, .3, .9), multi: 1,
        tg: (b, a) => { const m = bFront(b, a.seq, 2, .95); return { shape: "line", x: m.x, y: m.y + 40, ang: aimAt(a, () => Math.atan2(BT.y - m.y - 40, BT.x - m.x)), len: 600, w: 30, col: "255,150,60" } },
        strike: (b, a) => { const m = bFront(b, a.seq, 2, .95), q = aimAt(a, () => Math.atan2(BT.y - m.y - 40, BT.x - m.x)), x1 = m.x + Math.cos(q) * 600, y1 = m.y + 40 + Math.sin(q) * 600; snd("fire-breath", { rate: 1.6, vol: 1 }); heatUp(b, 15); shake(.3);
          for (let k = 0; k <= 12; k++) { const x = lerp(m.x, x1, k / 12), y = lerp(m.y + 40, y1, k / 12); bfx(b, "fx-breath", x, y - 40, { ms: 50, s: .7, rot: b.face > 0 ? q : q - Math.PI }) }
          linger(b, .35, () => segHit(b, m.x, m.y + 40, x1, y1, 22, 1.1)) } },
      // Tail spin: a full circle; roll out of reach. Enraged: a second spin after a short pause.
      tail: { seq: "atk-tail", eseq: "atk-etail", stages: (b, a) => stdA(b, a, .4, .35, .2, .2, .9), rng: [0, 170], cd: 3, w: 3, tell: b => tele(b, b.act, b.x, b.y, 135),
        next: b => { if (b.enraged && !b.tail2) { b.tail2 = 1; return "tail" } b.tail2 = 0; return null },
        strike: b => { shake(.45); snd("swing-heavy", { rate: .5 }); areaHit(b, b.x, b.y, 135, 1.1); for (let i = 0; i < 24; i++) { const q = i / 24 * 6.283; part({ x: b.x + Math.cos(q) * 120, y: b.y - 20 + Math.sin(q) * 70, vx: -Math.sin(q) * 260, vy: Math.cos(q) * 160, life: .35, size: 6, col: pick(["#ffb86a", "#ff7a3a", "#ffffff"]), add: 1 }) } } },
      // Wing gust: wind shoves the hero away and fireballs ride it.
      gust: { seq: "atk-gust", rng: [0, 520], cd: 6, w: 2, stages: () => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "hold" }, { f: [2, 3], d: 1.4, ev: "strike", tick: gustTick }, { f: [4, 5], d: .9, rec: 1 }],
        multi: 1, tg: (b, a) => { const m = bFront(b, "atk-gust", 2); return { shape: "cone", x: m.x, y: m.y + 40, ang: aimAt(a, () => towardP(b, m.x, m.y)), half: .55, r: 520 } },
        strike: (b, a) => { snd("boss-roar", { rate: 1.8, vol: .4 }); heatUp(b, 10); const m = bFront(b, "atk-gust", 2); bfx(b, "fx-gust", m.x + b.face * 60, m.y, { ms: 90 }); const n = nPh(b, [4, 5, 6]) + (b.enraged ? 2 : 0), q = aimAt(a, () => towardP(b, m.x, m.y)); for (let i = 0; i < n; i++) bq(b, .15 + i * .22, () => bshot(b, "fx-fireball", m.x, m.y, q + rand(-.45, .45), 150, { r: 12, acc: 200, vmax: 400, curve: rand(-.3, .3), curveT: 1, reflect: false })) } },
      // Triple fireball (phase 2): hops back, three fireballs at you; the third is white: parry it back into the furnace.
      fireball: { seq: "atk-fireball", ph: 2, rng: [100, 700], cd: 5, w: 3, stages: (b, a) => stdA(b, a, .35, .35, .1, .2, .9),
        hold: b => { const g = angTo(b.x, b.y) + Math.PI, q = { x: b.x + Math.cos(g) * 130, y: b.y + Math.sin(g) * 90 }; if (walkable(q.x, q.y)) bjump(b, q.x, q.y, .3, 50, null, true); snd("jump", { rate: .6 }) },
        strike: (b, a) => { heatUp(b, 15); snd("fireball-cast", { rate: .8 }); for (let i = 0; i < 3 + coop(b); i++) bq(b, i * .3, () => { const m = bFront(b, a.seq, 2, .9), last = i === 2; bshot(b, "fx-fireball", m.x, m.y, leadAng(m.x, m.y, 330, last ? .3 : .8), 330, { r: 13, arm: .22, dmgMult: 1.4, life: 3, reflect: last, col: last ? "#ffffff" : "#ff7a3a", bfx: { rot: "dir" } }) }) } },
      // Furnace stare (phase 2): the chest glows for a second over a front cone; standing in it at the end = SCORCHED (burns 4 s).
      stare: { seq: "atk-stare", ph: 2, rng: [0, 520], cd: 9, w: 1.5, multi: 1, stages: (b, a) => stdA(b, a, .5, .55, .1, .2, .9),
        tg: (b, a) => { const m = bFront(b, a.seq, 2, .6); return { shape: "cone", x: m.x, y: m.y + 60, ang: aimAt(a, () => towardP(b, m.x, m.y)), half: .5, r: 440, col: "255,150,60" } },
        hold: b => { glow(b.x, b.y - b.h * .5, 90, "rgba(255,160,60,.9)", .5); snd("fire-breath", { rate: .4, vol: .6 }) },
        strike: (b, a) => { heatUp(b, 15); const m = bFront(b, a.seq, 2, .6), q = aimAt(a, () => towardP(b, m.x, m.y)); flash(.15, "#ff9a3a"); if (!P.dead && dist(m.x, m.y + 60, P.x, P.y) < 440 && Math.abs(angDiff(Math.atan2(P.y - m.y - 60, P.x - m.x), q)) < .5 && P.iframes <= 0) { P.scorchT = 4; P.scorchK = b.atk * .07; popText(P.x, P.y - 90, "SCORCHED!", "#ff9a3a", true) } } },
      // Ember trail (phase 2): fire falls along your path, one burst every 0.2 s; keep moving and turn.
      rain: { seq: "atk-spit", ph: 2, stages: () => [{ f: 0, d: .25, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .25, tell: 1, face: 1, ev: "hold" }, { f: [2, 3], d: .3, ev: "strike" }, { f: [4, 5], d: 1.9, rec: 1, ev: "recover" }], rng: [0, 900], cd: 7, w: 2, multi: 1, tg: b => ({ x: b.x, y: b.y, r: 120, glint: 0 }),
        strike: b => { snd("boss-roar", { rate: 1.4, vol: .6 }); heatUp(b, 20); const n = nPh(b, [0, 8, 11]); for (let i = 0; i < n; i++) bq(b, i * .2, () => { const q = ahead(.55, .75, 20); if (walkable(q.x, q.y)) bmark(b, q.x, q.y, 58, .8, () => { areaHit(b, q.x, q.y, 58, .8); explode(q.x, q.y, 58, 0, ["#ffd27a", "#ff7a3a", "#ffffff"], false); snd("fireball-explode", { rate: 1.2, vol: .4 }) }, "rgba(255,70,70,.5)") }) } },
      // Sky dive (phase 3): flies off-screen, then dives across the arena three times along shadowed lanes that follow you.
      dive: { seq: "atk-dive", ph: 3, rng: [0, 900], cd: 9, w: 2, held: 0, next: b => b.enraged ? "grab" : null, stages: () => { const s = [{ f: 0, d: .45, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, ev: "skyUp" }, { hide: 1, d: .4 }]; for (let i = 0; i < 3; i++) s.push({ hide: 1, d: .85, ev: "diveWarn" }, { f: 3, d: .32, ev: "diveGo", tick: diveTick }); s.push({ f: 4, d: .2, ev: "diveLand" }, { f: [4, 5], d: 1.3, rec: 1 }); return s } },
      // Supernova (phase 3, full heat): never picked by weight alone; see dragonHeat.
      nova: { seq: "atk-nova", ph: 3, rng: [0, 3000], cd: 0, w: 99, held: 0, quick: 1, can: b => (b.heat || 0) >= 100,
        stages: (b, a) => [{ f: 0, d: .5, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, ev: "novaUp" }, { hide: 1, d: 3 * a.spd, ev: "novaCount" } /* real seconds: the 3-2-1 */, { hide: 1, d: .2, ev: "novaBoom" }, { f: 4, d: .3, ev: "novaLand" }, { f: [4, 5], d: 2, rec: 1 }] }
    },
    onEnrage: b => { b.cds.dive = 0; toastMsg("BURNING SKY: lava rings the arena!"); for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283, x = b.hx + Math.cos(q) * 470, y = b.hy + Math.sin(q) * 320; if (walkable(x, y)) bpool(b, x, y, "fx-meteor-hit", 60, 120, b.atk * .4, { fill: "rgba(255,110,50,.4)", cols: ["#ffb86a", "#ff7a3a"], bfx: null, lava: 1 }) } },
    onPhase: (b, n) => { if (n === 3) for (let i = 0; i < 4; i++) { const q = i * 1.57 + .4; bpool(b, b.hx + Math.cos(q) * 200, b.hy + Math.sin(q) * 130, "fx-meteor-hit", 56, 60, b.atk * .4, { fill: "rgba(255,110,50,.4)", cols: ["#ffb86a", "#ff7a3a"], bfx: null, lava: 1 }) } }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.4), Lv 2, the TUTORIAL boss: in phase 1 only one boar attacks at a time, rests are long and
  // there are no held timings or dodge punishes. From phase 2 the full pack plays by the v2 rules.
  //   Scrape-count charge: scrapes the ground 1-3 times (always 1 in phase 1), then charges along a lane that tracks until 0.2 s
  //     before it runs. Enraged: one 35 degree turn toward you mid-charge (dust puff + snort). A charge into a wall or rock sticks
  //     its tusks for 2 s: back exposed, +50 % damage.
  //   Face flip: a parry or a charged hit during a charge flips it on its back for 3 s (+50 % damage).
  //   PACK BOND: when a boar falls the others eat its quills: they heal 30 % and fight 10 % faster.
  //   Phase 2: quill burst (a ring of quills, some stick as mines), piglet stampede (lanes flash 0.8 s, one gap).
  //   Phase 3: rage stomp x3, then a short charge at you.
  boar: {
    scale: 1, r: 62, h: 96, enrageSeq: "atk-rager", wcol: "rgba(200,235,150,.9)", hw: 40, hh: 14, spd: 95, phases: [.66, .33], pace: 1.15, idle: [1.1, .95, .8],
    ms: { dormant: 650, idle: 200, move: 110 }, punish: ["tusk", "lunge"],
    always: (b, dt) => { updMines(b, dt); if (b.flipReq && b.state === "fight" && b.mode !== "phase") { b.flipReq = 0; boarFlip(b) } },
    busy: b => !b.enraged && b.mates.filter(m => m.act && m.state === "fight" && m.act.k !== "close").length >= (b.phase < 2 ? 1 : 2),
    dmgMul: (b, o) => { const a = b.act; if (!o.peek && a && a.k === "charge" && a.stages[a.si].ev === "strike" && P.atkT > 0 && P.chgLv >= 2) b.flipReq = 1; return (a && a.stages[a.si].ev === "stuck") || (b.flipped && b.stagger > 0) ? 1.5 : 1 },
    onMateDie: b => { for (const m of b.team) if (!m.dead && m.state === "fight") { const h = Math.round(m.mhp * .3); m.hp = Math.min(m.mhp, m.hp + h); m.lastHp = m.hp; m.bond = (m.bond || 0) + 1; if (window.NET) NET.heal(m, h); popText(m.x, m.y - m.h - 20, "+" + h, "#7dffb0", true); burst(m.x, m.y - 50, 12, ["#8ac86a", "#ffffff"], 200, .5, 5) } toastMsg("PACK BOND: the boars eat their fallen kin's quills!") },
    atk: {
      charge: { seq: "atk-charge", eseq: "atk-echarge", rng: [0, 700], cd: 4, w: 3, spam: 1, reps: [1, 2, 3], held: 0,
        stages: (b, a) => { const n = b.phase < 2 ? 1 : pick(nPh(b, [[1], [1, 3], [2, 3]])), s = []; for (let i = 0; i < n; i++) s.push({ seq: "atk-scrape", f: [0, 1], cyc: .16, d: .32, tell: 1, face: 1, ev: "scrape" });
          a.runI = n + 1; a.stuckI = n + 3; return s.concat([{ f: 1, d: .4, tell: 1, face: 1, ev: "aim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > lockT(b)) aimLane(b, a, 560, ahead(.3, .5)) } },
            { f: [2, 3], cyc: .08, d: 1.1, ev: "strike", tick: boarRun }, { f: 1, d: .4, tell: 1, ev: "reaim" }, { seq: "atk-stuck", f: [0, 1], cyc: .2, d: 2, rec: 1, ev: "stuck" }, { f: [4, 5], d: 1.2, rec: 1 }]) },
        scrape: b => { snd("boss-roar", { rate: 1.6, vol: .3 }); for (let i = 0; i < 8; i++) part({ x: b.x - b.face * 30, y: b.y, vx: -b.face * rand(40, 120), vy: -rand(20, 70), life: .5, size: 6, col: pick(["#b8d79a", "#d8c8a0"]) }) }, // count the scrapes
        aim: (b, a) => aimLane(b, a, 560, ahead(.3, .5)), strike: (b, a) => { a.turned = 0; snd("boss-roar", { rate: 1.4, vol: .5 }); if ((b.enraged || b.phase > 1) && !a.joined) stampede(b) },
        stuck: b => { shake(.4); snd("boss-slam", { rate: 1.2 }); popText(b.x, b.y - b.h - 20, "STUCK!", "#ffe27a", true); burst(b.x + b.face * b.r, b.y - 20, 14, ["#ffffff", "#a8784a"], 200, .4, 5) } }, /* from phase 2 the pack charges together (crossing lanes) */
      // Tusk sweep: 180 degrees in front; the knockback throws you toward its quill mines.
      tusk: { seq: "atk-tusk", stages: (b, a) => stdA(b, a, .35, .3, .12, .15, .8), rng: [0, 160], cd: 2, w: 3, can: calm, tell: (b, a) => { a.arc = 125 }, strike: (b, a) => { fxFront(b, a, "fx-smear", { ms: 45 }); snd("swing-heavy", { rate: .9 }); if (arcHit(b, 125, Math.PI / 2, 1.1) === true && !P.dead) tossHero(angP(b.x, b.y), 70, 220) } },
      // Quill mines: quills stick in the ground (step on one and it hurts); a charge through them launches them at you. Phase 2: a ring of quills flies out too.
      mines: { seq: "atk-mines", stages: (b, a) => stdA(b, a, .35, .35, .15, .15, .8), rng: [0, 650], cd: 5, w: 2, can: b => calm(b) && b.mines.length < 10, multi: 1, strike: (b, a) => {
        const p = bFront(b, a.seq, 2, .5); snd("swing", { rate: .7 }); for (let i = 0; i < nPh(b, [4, 5, 6]); i++) { const q = ahead(.5, rand(0, 1), 150); lobTo(b, p.x, p.y - 20, q.x, q.y, .5 + i * .05, 110, "fx-thorn", l => { if (walkable(l.tx, l.ty)) b.mines.push({ x: l.tx, y: l.ty, t: 0 }) }) }
        if (b.phase > 1) bq(b, .15, () => ringShot(b, "fx-thorn", b.x, b.y - 30, 8 + 2 * coop(b), 250, { r: 9, reflect: false, life: 1.6, bfx: { rot: "dir" } })) } },
      // Root toss: a clod of earth that bounces toward you three times.
      toss: { seq: "atk-toss", stages: (b, a) => stdA(b, a, .4, .35, .15, .15, .8), rng: [150, 650], cd: 4, w: 2, can: calm, strike: (b, a) => { snd("boss-slam", { rate: 1.2, vol: .6 }); const p = bFront(b, a.seq, 2, .6); clodHop(b, p.x, p.y, 3) } },
      // Piglet stampede (phase 2): five lanes cross the fight, one is free; the lanes flash 0.8 s, then the piglets run.
      piglets: { seq: "atk-rage", ph: 2, stages: (b, a) => stdA(b, a, .4, .3, .1, .15, .9), rng: [0, 900], cd: 11, w: 1.5, can: calm, multi: 1, strike: b => pigletRun(b) },
      // Rage stomp (phase 3): three stamps walking forward, each one a quake, then a short charge at you.
      rage: { seq: "atk-rage", ph: 3, rng: [0, 420], cd: 6, w: 2, can: calm, next: () => "lunge", stages: (b, a) => { const s = [{ f: 0, d: .45, tell: 1, face: 1, ev: "tell" }]; for (let i = 0; i < 3; i++) s.push({ f: 1, d: Math.max(.25, .4 * a.spd), tell: 1, face: 1, ev: "stompAim" }, /* each stomp mark shows at least 0.4 s */ { f: 2 + i % 2, d: .2, ev: "stomp" }); s.push({ f: [4, 5], d: .5, rec: 1 }); return s },
        stompAim: (b, a) => { const q = angTo(b.x, b.y); a.sx = b.x + Math.cos(q) * 55; a.sy = b.y + Math.sin(q) * 55; bmark(b, a.sx, a.sy, 78, a.stages[a.si].d / a.spd * a.tellK) },
        stomp: (b, a) => { moveEnt(b, a.sx - b.x, a.sy - b.y); shake(.45); snd("boss-slam", { rate: 1.1 }); areaHit(b, b.x, b.y, 78, 1); bwave(b, b.x, b.y, "fx-leafwave", { sp: 260, life: .9, low: 1 }) } },
      // Lunge: the short charge after the rage stomps and the dodge punish (never picked on its own).
      lunge: { seq: "atk-charge", eseq: "atk-echarge", rng: [0, 0], can: () => false, cd: 1, w: 0, held: 0, stages: () => runSt(.32, .45, 1.0), aim: (b, a) => aimLane(b, a, 300, ahead(.2, .6)), run: (b, a, dt) => { const r = runStep(b, a, dt, 600, 1, ["#b8d79a", "#d8c8a0"]); if (r === "parry") { endAct(b, true); return boarFlip(b) } if (r === "wall") jumpStage(b, a, 3) }, strike: () => snd("boss-roar", { rate: 1.7, vol: .4 }) }
    }
  },
  // Signature: SHROOMLING STREAM. A small mushroom pops out every 3 / 2 / 1.5 s (at most 6) to nip and pester you.
  // v2 (Design/Boss-Movesets-v2.md 3.5), Lv 4. Signature: SPORE BOMB. A spore sticks to you for 3 s, then bursts into a
  // cloud that stays 8 s; dashing does not shake it off, so carry it away from the fight and come back.
  //   Feast race: three Shroomlings waddle to him along marked paths; each one that arrives is eaten (+5 % HP). Kill them on the way.
  //   Variable hop: 2-3 hops whose landing ring follows you until 0.2 s before; each landing sends a low spore ring (jump it).
  //     Run too far and he leaps high and comes down on you.
  //   Phase 2: power caps (three big caps; while one stands Shroomlings come twice as fast; chopping one puffs spores),
  //     cap spin with spore lanes (four lines of spores that stay 5 s, then a second spin crosses them).
  //   Phase 3: hide in the court (smoke; he shrinks among six fake kings that walk like him; the real one glints every 2 s;
  //     hitting a fake pops a spore cloud, hitting him ends it), rally in two waves 0.4 s apart.
  mushroom: {
    scale: 2, r: 50, h: 130, enrageSeq: "atk-enrage", wcol: "rgba(255,200,215,.9)", hw: 32, hh: 12, spd: 68, phases: [.66, .33], pace: 1.1, idle: [1.1, .95, .8],
    ms: { dormant: 750, idle: 220, move: 160 }, punish: ["hop", "spore"],
    always: (b, dt) => { shroomStream(b, dt); sporeTick(b, dt); courtCheck(b) },
    dmgMul: (b, o) => { const a = b.act; if (!o.peek && a && a.k === "court" && a.stages[a.si].ev === "courtGo") { popText(b.x, b.y - 90, "FOUND YOU!", "#ffe27a", true); jumpStage(b, a, a.si + 1) } return 1 },
    atk: {
      feast: { seq: "atk-feast", t: [.4, .5, .2, .2, .9], rng: [0, 900], cd: 9, w: 2, can: b => b.hp < b.mhp * .97, strike: b => feastRace(b) },
      hop: { seq: "atk-hop", eseq: "atk-ehop", stages: (b, a) => hopSt(b, a, nPh(b, [2, 3, 3]), a.hopK = Math.max(1, .8 * a.spd)), rng: [0, 2000], cd: 4, w: 3 },
      // Spore bomb: a lobbed spore; where it lands on you it sticks (see sporeTick), elsewhere it puffs a small cloud.
      spore: { seq: "atk-spore", stages: (b, a) => stdA(b, a, .4, .35, .1, .2, 1.0), rng: [120, 750], cd: 7, w: 2, tg: b => ({ x: BT.x, y: BT.y, r: 46, at: h => { if (h.life - h.t > .2) { h.x = BT.x; h.y = BT.y } } }),
        strike: (b, a) => { const p = bFront(b, a.seq, 6, .6), q = a.tgH && a.tgH[0] || BT; snd("spore-burst", { rate: .8 }); lobTo(b, p.x, p.y, q.x, q.y, .55, 120, "fx-sporebomb", l => sporeLand(b, l.tx, l.ty), "#d85a6a", 0) } },
      caps: { seq: "atk-plant", ph: 2, stages: (b, a) => stdA(b, a, .45, .35, .1, .3, 1.0), rng: [0, 900], cd: 12, w: 2, can: b => myFoes(b, "powercap").length < 2, strike: b => plantCaps(b) },
      // Cap spin (phase 2): spits four spore lanes, spins like a top bouncing off walls, then spins once more across the lanes.
      spin: { seq: "atk-spin", eseq: "atk-espin", ph: 2, rng: [0, 700], cd: 7, w: 2, stages: (b, a) => { if (!b.act || b.act.k !== "spin") b.spin2 = b.spinNext || false; b.spinNext = false; return [{ f: [0, 1], d: .5, tell: 1, face: 1, ev: "tell" }, { f: [2, 3], cyc: .06, d: 2.5, ev: "spinGo", tick: capSpin }, { f: [4, 5], cyc: .25, d: 1.5, rec: 1, ev: "dizzy" }] },
        next: b => (b.spinNext = !b.spin2) ? "spin" : null, // the second spin (b.spin2) crosses the lanes; a cancelled spin starts fresh
        tg: (b, a) => ({ shape: "line", x: b.x, y: b.y, ang: aimAt(a, () => angTo(b.x, b.y)), len: 520, w: b.r * 1.6 }),
        spinGo: (b, a) => { if (!b.spin2) sporeLanes(b); a.ang = aimAt(a, () => angTo(b.x, b.y)); a.sring = telegraph(b, { r: b.r + 22, t: a.stages[a.si].d / a.spd, snd: 0, glint: 0 }); /* follows the spinning cap (capSpin) */ snd("boss-roar", { rate: 1.7, vol: .4 }) },
        dizzy: (b, a) => { if (a.sring) a.sring.t = a.sring.life; if (!b.spin2) popText(b.x, b.y - b.h - 20, "DIZZY", "#ffe27a", true); else jumpStage(b, a, a.stages.length) } },
      court: { seq: "atk-hide", ph: 3, rng: [0, 900], cd: 14, w: 2, stages: () => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { seq: "move", f: [0, 1, 2, 3, 4, 5], cyc: .16, d: 6, ev: "courtGo", tick: courtTick }, { f: [4, 5], d: .3, ev: "courtOut" }, { f: 5, d: .8, rec: 1 }] },
      // Rally (phase 3): every Shroomling jumps at you, in two waves 0.4 s apart.
      rally: { seq: "atk-rally", ph: 3, t: [.5, .4, .2, .2, .9], rng: [0, 900], cd: 8, w: 2, can: b => myFoes(b, "shroomling").length >= 2, strike: b => rallyShrooms(b) }
    }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.7), Lv 7. Signature: ROYAL DUO, part 1. The Queen is the target; she marks you for
  // the King's runs. MARK AND CHARGE: lead his charge into her and both crash (she is stunned 2.5 s).
  //   Returning boomerangs: they pause 0.3 s at the apex with a glint, re-aim at you, then come back fast.
  //   Phase 2: triple flit dive (each dive re-aims during its own 0.4 s wind-up; the 3rd stops short, then a tail whip),
  //   swarm carpet (a band of scarabs crosses the floor with one gap). SURVIVOR INHERITS: when she dies the King throws her
  //   boomerangs from his horn.
  scarab: {
    scale: 2, r: 50, h: 120, enrageSeq: "atk-enrage", wcol: "rgba(245,215,160,.9)", hw: 40, hh: 14, spd: 90, phases: [.5], pace: 1.05, idle: [.9, .75],
    ms: { dormant: 700, idle: 190, move: 120 }, punish: ["flit", "boomerang"],
    always: (b, dt) => updEggs(b, dt),
    atk: {
      // Royal mark: a golden sigil follows you for 1.2 s, then locks; the King's next run heads for it.
      mark: { seq: "atk-mark", rng: [0, 900], cd: 5, w: 2, can: b => b.partner.state === "fight" && !b.partner.royal, stages: () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "hold" }, { f: [2, 3], d: .3, ev: "strike" }, { f: [4, 5], d: .7, rec: 1, ev: "recover" }], strike: b => royalMark(b) },
      // Egg bombs: eggs that hatch a scorpion or explode after 1.5 s; hit one and it flies back at her.
      eggs: { seq: "atk-eggs", eseq: "atk-eeggs", t: [.4, .35, .15, .15, .8], rng: [0, 700], cd: 4, w: 3, strike: (b, a) => { const p = bFront(b, a.seq, 2); snd("spore-burst", { rate: .6 }); for (let i = 0; i < nPh(b, [3, 4]); i++) { const q = ahead(.6, rand(.3, 1), 130); lobTo(b, p.x, p.y, q.x, q.y, .65 + i * .08, 130, "fx-egg", l => layEgg(b, l.tx, l.ty, 1.5), "#f2e6c8") } } },
      // Gold boomerangs: fly out to the sides and swing back in.
      boomerang: { seq: "atk-boomerang", eseq: "atk-eboomerang", t: [.35, .35, .12, .12, .8], rng: [100, 750], cd: 3, w: 3, multi: 1,
        tg: (b, a) => { const p = bFront(b, a.seq, 2), q = aimAt(a, () => towardP(b, p.x, p.y)); return [{ shape: "cone", x: p.x, y: p.y + 30, ang: q, half: 1.25, r: 300 }] }, // they swing out wide and back in across the middle
        strike: (b, a) => { const p = bFront(b, a.seq, 2), q = aimAt(a, () => towardP(b, p.x, p.y)); snd("swing", { rate: 1.3 }); for (let i = 0; i < nPh(b, [2, 3]) + Math.min(2, coop(b)); i++) { const s = i % 2 ? 1 : -1; bq(b, i * .12, () => boomApex(b, bshot(b, "fx-gold", p.x, p.y, q - s * rand(.8, 1.05), 320, { curve: s * 1.3, curveT: .55, life: 3.2, r: 11, bfx: { rot: "spin" } }))) } } },
      // Flit: a short hop away when you crowd her (then a recovery you can punish).
      // Triple flit dive (phase 2): three short dives, each re-aiming in its own wind-up; the 3rd stops short, then a tail whip.
      dive: { seq: "atk-dive", ph: 2, rng: [100, 650], cd: 6, w: 2, stages: () => { const s = []; for (let i = 0; i < 3; i++) s.push({ f: 0, d: .4, tell: 1, face: 1, ev: "flitAim", tick: diveTrack }, { f: [2, 3], d: .3, ev: "flitGo" }); s.push({ f: 1, d: .35, ev: "scWhipTell" }, { f: [2, 3], d: .2, ev: "scWhip" }, { f: [4, 5], d: 1, rec: 1 }); return s } },
      // Swarm carpet (phase 2): a band of tiny scarabs crosses the floor with one gap.
      swarm: { seq: "atk-swarm", ph: 2, stages: (b, a) => stdA(b, a, .45, .35, .1, .2, 1.0), rng: [0, 900], cd: 9, w: 2, strike: b => swarmCarpet(b) },
      flit: { seq: "atk-flit", rng: [0, 140], cd: 3, w: 4, stages: () => leapSt(.45), hold: b => { b.leapT = spotNear(b.x * 2 - BT.x, b.y * 2 - BT.y, 0, 60) || spotNear(b.x, b.y, 150, 230) || { x: b.x, y: b.y } }, strike: b => { snd("jump", { rate: .9 }); bjump(b, b.leapT.x, b.leapT.y, .45, 90, () => burst(b.x, b.y, 10, ["#f1d3a0", "#d9b07a"], 160, .4, 5), true) } }
    }
  },
  // Signature: ROYAL DUO, part 2. While the Queen lives the King never stops: he zooms across the arena and nothing hurts him.
  // When she dies he lands, grieves (phase 2) and fights like any boss, with an idle you can punish.
  // v2: his zoom re-aims until 0.3 s before he runs. Grief (phase 2): horn plough (the trench turns into a spike line
  // 0.6 s later; hit a wall and his horn sticks 1.8 s), hardhead slam (the shadow follows you until 0.2 s before he drops,
  // then a sand clod flies forward), a dung ball that bounces off walls 3 times, and the Queen's boomerangs.
  scarabking: {
    scale: 2, r: 52, h: 130, enrageSeq: "atk-grief", wcol: "rgba(255,215,120,.9)", hw: 40, hh: 14, spd: 95, phases: [], pace: 1.05, idle: [0, .75], poise: .12, phaseTxt: { 2: "GRIEF!" },
    ms: { dormant: 700, idle: 190, move: 120 }, punish: ["horn", "slam"],
    immune: (b, o) => { if (b.grief) return false; if (!o.peek && b.clangT <= 0) { b.clangT = .3; popText(b.x, b.y - b.h - 10, "IMMUNE", "#c8c8ff"); sparks(b.x, b.y - b.h * .5, 8, ["#ffffff", "#ffd27a"], 260); snd("parry", { rate: 2.2, vol: .35 }) } return true },
    always: (b, dt) => { updEggs(b, dt); const r = b.royal; if (r) { r.t += dt; if (r.t < r.lock) { r.x = BT.x; r.y = BT.y } r.h.x = r.x; r.h.y = r.y; if (r.t > 5) { r.h.t = r.h.life; b.royal = null } } },
    onMateDie: b => { b.grief = true; b.royal = null; enterPhase(b, 2); toastMsg("The King takes up the Queen's boomerangs!") },
    atk: {
      zoom: { seq: "atk-zoom", until: 1, spam: 1, rng: [0, 3000], cd: 0, w: 1, stages: () => [{ f: [0, 1], d: .55, tell: 1, face: 1, ev: "aim", tick: (b, a) => { if (!a.royal && a.stages[a.si].d / a.spd * a.tellK - a.st > .3) aimLane(b, a, 760, BT) } }, { f: [2, 3], cyc: .06, d: 1.1, ev: "strike", tick: (b, a, dt) => { const r = runStep(b, a, dt, 720, .9, ["#f1d3a0", "#d9b07a"]); if (r) return endAct(b, r === "parry"); const Q = b.partner; if (a.royal && Q && Q.state === "fight" && !Q.dead && dist(b.x, b.y, Q.x, Q.y) < b.r + Q.r) { royalCrash(b, Q); endAct(b, true) } } }, { f: 1, d: .1 }],
        aim: (b, a) => { const r = b.royal; a.royal = !!(r && r.t >= r.lock); aimLane(b, a, 760, a.royal ? r : BT); if (a.royal) { r.h.t = r.h.life; b.royal = null } snd("boss-tell", { rate: 1.5, vol: .5 }) } },
      // Dung ball: rolls after you, growing as it goes. Roll past it.
      dung: { seq: "atk-dung", eseq: "atk-edung", ph: 2, rng: [0, 800], cd: 6, w: 2, stages: () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "hold" }, { f: [2, 3], d: .3, ev: "strike" }, { f: [4, 5], d: .8, rec: 1, ev: "recover" }], tg: b => ({ shape: "line", x: b.x + b.face * 50, y: b.y, ang: towardP(b, b.x, b.y - 20), len: 360, w: 60 }), strike: b => { snd("sand-rumble", { rate: 1.3 }); bshot(b, "fx-dung", b.x + b.face * 50, b.y - 20, towardP(b, b.x, b.y - 20), 140, { force: 1, r: 14, grow: 42, reflect: false, life: 6, bounce: 3, acc: 25, vmax: 300, dmg: b.atk * 1.3, ghost: 1, col: "#6a4a2a", bfx: { perR: .033 }, onGone: q => bfx(b, "fx-dunghit", q.x, q.y + 10, { ms: 80 }) }) } },
      // Horn plough: a horn-down charge (the lane follows you until 0.2 s before); 0.6 s later the trench bursts into spikes.
      horn: { seq: "atk-horn", eseq: "atk-ehorn", ph: 2, rng: [0, 700], cd: 4, w: 3, stages: () => [{ f: 0, d: .45, tell: 1, face: 1, ev: "plAim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > lockT(b)) aimLane(b, a, 520, BT) } }, { f: 1, d: .15, face: 1 }, { f: [2, 3], cyc: .08, d: .65, ev: "plGo", tick: ploughRun }, { f: [4, 5], d: .9, rec: 1, ev: "plEnd" }],
        plAim: (b, a) => { aimLane(b, a, 520, BT); snd("boss-tell", { rate: 1.2, vol: .5 }) }, plGo: (b, a) => { a.px = b.x; a.py = b.y; snd("sand-rumble", { rate: 1.3 }) },
        plEnd: (b, a) => { const x0 = a.px ?? b.x, y0 = a.py ?? b.y, x1 = b.x, y1 = b.y, g = Math.atan2(y1 - y0, x1 - x0), L = dist(x0, y0, x1, y1); if (L < 30) return;
          telegraph(b, { shape: "line", x: x0, y: y0, ang: g, len: L, w: 40, t: .6 }); bq(b, .6, () => { shake(.4); snd("boss-slam", { rate: 1.2 }); linger(b, .3, () => segHit(b, x0, y0, x1, y1, 34, .9)); for (let d = 0; d < L; d += 70) bfx(b, "fx-sandwave", x0 + Math.cos(g) * d, y0 + Math.sin(g) * d, { ms: 70, ground: true }) }) } },
      // Hardhead slam: hops, hangs over a shadow that follows you until 0.2 s before he drops horn-first, then flings a sand clod.
      slam: { seq: "atk-slam", ph: 2, rng: [0, 650], cd: 6, w: 2, stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "slUp" }, { f: 1, d: .6, tick: hopTrack }, { f: [2, 3], d: .25 }, { f: [4, 5], d: 1.0, rec: 1 }],
        slUp: (b, a) => { const dur = (.6 + .25) / a.spd + .35 / a.spd * a.tellK; snd("jump", { rate: .6 }); a.hm = telegraph(b, { x: BT.x, y: BT.y, r: 72, t: dur });
          bjump(b, BT.x, BT.y, dur, 170, () => { shake(.6); snd("boss-slam"); bImpact(b, b.x, b.y, 1); areaHit(b, b.x, b.y, 70, 1.2); bshot(b, "fx-dung", b.x, b.y - 20, towardP(b, b.x, b.y - 20), 380, { r: 13, life: 1.2, reflect: false, bfx: { rot: "spin", s: 1 } }) }, true) } },
      // Egg hatch: every egg left on the ground hatches at once, and he lays two more.
      hatch: { seq: "atk-hatch", ph: 2, t: [.45, .4, .2, .2, 1.0], rng: [0, 900], cd: 9, w: 1.5, tg: b => FOES.filter(e => e.type === "egg" && !e.dead).map(e => ({ x: e.x, y: e.y, r: 60, col: "255,215,120", more: .1, glint: 0 })), strike: b => { snd("spore-burst", { rate: .5 }); for (const e of FOES) if (e.type === "egg" && !e.dead) e.fuse = Math.min(e.fuse, .05), e.hatch = 1; for (let i = 0; i < 2; i++) { const q = spotNear(b.x, b.y, 80, 140); if (q) layEgg(b, q.x, q.y, 1.2) } } }
    }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.8), Lv 8. Signature: TREMOR SENSE. Under the sand it hunts by sound: a dash is loud,
  // a swing is loud, walking is quiet and standing still is silent (it heads for where it last heard you). Every hit
  // takes half the hero's max HP, so two hits kill. QUICKSAND: sand swirls show 1 s before each pit sets; 0.6 s in one
  // and you are stuck (only a dash in the last 0.35 s before the gulp frees you). Dodge windows are real seconds.
  //   Ambush: the burst ring follows you until 0.25 s before it erupts; the burst stays live 0.3 s.
  //   THUMPER POSTS: hit a post and it pounds 4 s; an ambush in that time goes to the post and the worm comes up stunned
  //     2 s (not when enraged). Three new posts every phase.
  //   Breach arc: bursts out, arcs over the bowl to where you are (the landing follows you until 0.25 s before), and
  //     rocks fly out diagonally at both ends. Sand snare: a ring of quicksand with one gap (pulls 20 % harder).
  //   Phase 2: MAW WINDOW (a missed ambush leaves the head up 2 s: the tongue takes double damage, but standing in front
  //     of the mouth for 1 s gets you gulped), triple strike.
  //   Phase 3: twin ripples (one is a decoy: no sand spray, a hollow puff), sliding pit (pulls you to its middle while
  //     rocks roll in from the rim, then the worm comes up in it). Enraged: a sandstorm and far more quicksand.
  sandworm: {
    scale: 2, enrageSeq: "atk-enrage", r: 50, h: 160, wcol: "rgba(240,210,150,.9)", hw: 34, hh: 14, spd: 72, phases: [.66, .33], noHop: 1, pace: .9, // pace 1.2 -> .9 (Seiya, 11 Dec: too fast to dodge)
    idle: [1.0, .85, .7],
    ms: { dormant: 800, idle: 200, move: 150 }, punish: ["ambush", "breach"],
    always: (b, dt) => { updSand(b, dt); wormSense(b, dt) },
    dmgMul: (b, o) => { const a = b.act; if (a && a.maw && a.stages[a.si].rec) { if (!o.peek && T - (b.tongueAt || 0) > .4) { b.tongueAt = T; popText(b.x, b.y - b.h - 10, "TONGUE!", "#ffe27a") } return 2 } return 1 },
    storm: 1, onEnrage: () => toastMsg("A sandstorm rises!"),
    atk: {
      // Ambush: dives, hunts under the sand (a ripple shows where), then bursts up under you after a 0.5 s warning that locks 0.25 s before.
      ambush: { seq: "atk-ambush", rng: [0, 900], cd: 3.5, w: 3, stages: (b, a) => [{ seq: "move", f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { seq: "move", f: 1, d: .25, ev: "dive" }, { seq: "move", f: 2, d: .2, inv: 1 }, { hide: 1, d: 1.6, ev: "under", tick: huntTick }, { hide: 1, d: .5 * a.spd, ev: "rise", tick: riseTick }, { seq: b.enraged ? "atk-eambush" : "atk-ambush", f: 2, d: .12, ev: "erupt" }, { f: 3, d: .15 }, { f: [4, 5], d: 1.1 * a.rspd, rec: 1, ev: "mawChk", tick: mawTick }] },
      // Breach arc: out of the sand at A, over the bowl, down at B.
      breach: { seq: "atk-breach", rng: [250, 900], cd: 6, w: 2, stages: (b, a) => [{ seq: "move", f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { seq: "move", f: 1, d: .25, ev: "dive" }, { hide: 1, d: .75 * a.spd, ev: "bAim", tick: breachAim }, { f: [2, 3], d: .75, ev: "bLeap" }, { f: [4, 5], d: 1.0 * a.rspd, rec: 1 }],
        bAim: (b, a) => { a.bx = b.x; a.by = b.y; a.tx = BT.x; a.ty = BT.y; a.hB = telegraph(b, { x: a.tx, y: a.ty, r: 84, t: a.stages[a.si].d / a.spd + .75 }); a.hL = telegraph(b, { shape: "line", x: b.x, y: b.y, ang: angTo(b.x, b.y), len: dist(b.x, b.y, a.tx, a.ty), w: 30, t: a.stages[a.si].d / a.spd, snd: 0, glint: 0, col: "255,200,120" }); snd("sand-rumble", { rate: 1.2 }) },
        bLeap: (b, a) => { shake(.4); snd("boss-slam", { rate: 1.2 }); bfx(b, "fx-erupt", b.x, b.y - 20, { ms: 70 }); linger(b, .3, () => areaHit(b, a.bx, a.by, 70, .8)); sandRocks(b, b.x, b.y, .785);
          bjump(b, a.tx, a.ty, .75 / a.spd, 190, () => { shake(.6); snd("boss-slam"); bfx(b, "fx-erupt", b.x, b.y - 20, { ms: 70 }); linger(b, .3, () => wormHit(b, b.x, b.y, 84)); sandRocks(b, b.x, b.y, 0) }, true) } },
      // Sand snare: quicksand swirls form in a ring round you with one gap, and one right under you. Get out before they set.
      snare: { seq: "atk-snare", eseq: "atk-esnare", rng: [0, 900], cd: 6, w: 2, stages: (b, a) => [{ f: 0, d: .25, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .25, tell: 1, face: 1, ev: "hold" }, { f: [2, 3], d: .2, ev: "strike" }, { f: [4, 5], d: 1.1 * a.rspd, rec: 1 }], strike: b => sandSnare(b) },
      // Triple strike (phase 2): bursts up under you three times in a row (more with more players).
      triple: { seq: "atk-triple", ph: 2, rng: [0, 900], cd: 7, w: 2, stages: (b, a) => { const s = [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .25, ev: "dive" }, { f: 1, d: .2, inv: 1 }, { hide: 1, d: .2, ev: "under" }], n = 2 + Math.min(2, coop(b));
        for (let i = 0; i < n; i++) { s.push({ hide: 1, d: .5 * a.spd, ev: "rise", tick: riseTick }, { f: 2, d: .12, ev: "erupt" }, { f: 3, d: .15 }); if (i < n - 1) s.push({ f: 5, d: .15, inv: 1, ev: "dive" }, { hide: 1, d: .1 }) }
        s.push({ f: 4, d: 1.1 * a.rspd, rec: 1 }); return s } },
      // Sliding pit (phase 3): a wide pit opens under you and pulls you to its middle, rocks roll in from the rim, then it erupts from the pit.
      pit: { seq: "atk-pit", ph: 3, rng: [0, 900], cd: 8, w: 2, stages: (b, a) => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .25, ev: "pitOpen" }, { f: 2, d: .2, inv: 1 }, { hide: 1, d: 1.6 * a.spd }, { hide: 1, d: .5 * a.spd, ev: "pitRise" }, { f: 3, d: .12, ev: "erupt" }, { f: 4, d: .15 }, { f: 5, d: 1.1 * a.rspd, rec: 1 }],
        pitOpen: (b, a) => { BEV.dive(b); a.trap = sandPit(b, BT.x, BT.y, .7, 120) || { x: BT.x, y: BT.y }; a.trap.slide = 1; for (let i = 0; i < 3; i++) bq(b, .6 + i * .35, () => pitRock(b, a.trap)) },
        pitRise: (b, a) => { a.tx = a.trap.x; a.ty = a.trap.y; telegraph(b, { x: a.tx, y: a.ty, r: 84, t: .5 }); snd("sand-rumble", { rate: 1.4 }); shake(.3) } },
      // Gulp: never picked; starts when the hero gets stuck in quicksand or lingers in front of the open maw.
      gulp: { seq: "atk-gulp", rng: [0, 0], w: 0, can: () => false, stages: (b, a) => [{ f: 1, d: .15 * a.spd, ev: "dive" }, { hide: 1, d: 1.05 * a.spd }, { f: 3, d: .12, ev: "gulpBite" }, { f: 4, d: .15 }, { f: 5, d: 1.1 * a.rspd, rec: 1 }] }
    }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.10), Lv 18 showcase. ALWAYS TELEPORTING: it never walks; between moves it blinks round you.
  //   Rend string: 1-4 teleport slashes on a fast beat, then a pause and an uppercut on a different beat (its own glint).
  //   Shard cage: white shards can be parried (a parried shard that hits it staggers it 1.5 s), purple ones must be dodged.
  //   Fake-out drop: blinks above you; the shadow follows until 0.25 s before the fall, and 1 time in 3 it stops, ticks and
  //     re-aims once.
  //   Phase 2 MIRROR ECHO: a frost phantom repeats every rend slash 0.5 s later on the far side of you (a frost mark shows where).
  //     Glacial lances (each line live 0.3 s); decoys that burst into homing shards when their time runs out.
  //   Phase 3: freezing fog (a breath cone leaves fog for 4 s; standing in it builds chill until you freeze for 1 s; dashing does
  //     not clear it). Enraged: TWIN WRAITH, a clone with its current HP that fights exactly like it.
  wraith: {
    scale: 2, r: 40, h: 160, wcol: "rgba(210,235,255,.9)", hw: 22, hh: 10, spd: 85, phases: [.66, .33], hover: 18, noHop: 1, noWalk: 1, pace: 1.35, idle: [.8, .65, .55],
    ms: { dormant: 800, idle: 210, move: 160 }, enrageSeq: "atk-fury", eye: [.25, .94], punish: ["drop", "rend"], // true-pixel art (tools/bosses/grid-wraith.json)
    vs: { "anti-air": () => 1.2 }, // it floats
    dmgMul: (b, o) => { if (o.refl && !o.peek) { b.stagger = Math.max(b.stagger || 0, 1.5); popText(b.x, b.y - b.h - 20, "SHATTERED!", "#dff4ff", true) } return 1 },
    idleTick: (b, dt) => wraithIdle(b, dt),
    always: (b, dt) => wraithFog(b, dt),
    onEnrage: b => summonClone(b),
    atk: {
      // The ice reaper: a string of teleport-slashes (see rendSt), the uppercut, then a long slump to punish.
      rend: { stages: (b, a) => rendSt(b, a), quick: 1, held: 0, rng: [0, 800], cd: 2.5, w: 4, hit: { r: 60, dmg: 1 } },
      // Shard cage: shards appear all round you, then fly in. White ones can be parried, purple ones can't.
      cage: { seq: "atk-cage", eseq: "atk-ecage", stages: (b, a) => stdA(b, a, .35, .35, .12, .12, .7), rng: [0, 700], cd: 3, w: 3, can: b => b.hist[0] !== "rend", strike: b => { snd("ice-shatter"); shardCage(b, nPh(b, [5, 6, 8]) + 2 * coop(b), .5) } },
      // Fake-out drop: blinks above you and falls on a shadow that follows you; sometimes it stops and re-aims once.
      drop: { seq: "atk-drop", rng: [0, 900], cd: 4, w: 3, held: 0, stages: (b, a) => [{ seq: "atk-blink", f: 0, d: .1, face: 1, ev: "tpOut" }, { seq: "atk-blink", f: [1, 2], d: .14, inv: 1 }, { hide: 1, d: .85 * a.spd, ev: "dropAim", tick: dropTick }, { seq: "atk-blink", f: 3, d: .08, ev: "dropHit" }, { seq: "stagger", f: [0, 1], cyc: .3, d: 1, rec: 1 }] },
      // Glacial lances (phase 2): three ice lines cross at you and strike one after another; step off each line in time.
      lances: { seq: "atk-cage", eseq: "atk-ecage", ph: 2, stages: (b, a) => stdA(b, a, .4, .35, .12, .12, .8), rng: [0, 900], cd: 6, w: 2, multi: 1, strike: b => glacialLances(b) },
      // Mirror decoys (phase 2): two decoys that blink round you and really slash; two hits break one. When their time runs out they burst into homing shards.
      decoy: { seq: "atk-decoy", ph: 2, rng: [0, 900], cd: 12, w: 2, can: b => myFoes(b, "decoy").length === 0, stages: () => castSt(.6, .3, .6), strike: b => { snd("boss-teleport"); for (let i = 0; i < 2 + (coop(b) ? 1 : 0); i++) { const q = spotNear(BT.x, BT.y, 180, 260); if (q) { const e = bspawn(b, "decoy", q.x, q.y, 3); if (e) Object.assign(e, { life: 7, tpT: rand(.4, 1), fakeT: 0, swing: 0, atk: b.atk * .7, dmgMul: () => 0, shard: 1, face: BT.x < q.x ? -1 : 1 }) } } } }, // dmgMul 0: every hit does 1 of its 2 HP
      // Freezing fog (phase 3): a slow breath cone; the fog stays 4 s.
      fog: { seq: "atk-fog", ph: 3, rng: [0, 600], cd: 9, w: 2, multi: 1, stages: (b, a) => stdA(b, a, .45, .4, .15, .3, .8),
        tg: (b, a) => ({ shape: "cone", x: b.x, y: b.y, ang: aimAt(a, () => angTo(b.x, b.y)), half: .45, r: 420, col: "200,230,255" }),
        strike: (b, a) => { snd("fire-breath", { rate: .5, vol: .8 }); const q = aimAt(a, () => angTo(b.x, b.y)); for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) { const r = 110 + k * 95, g = q + j * .28, x = b.x + Math.cos(g) * r, y = b.y + Math.sin(g) * r * .75; if (walkable(x, y)) (b.fog ||= []).push({ x, y, r: 62, t: 0, life: 4 }) } } }
    }
  },
  // v2 (Design/Boss-Movesets-v2.md 3.11), Lv 17. SHIFTING ARENA: phase 1 icicles leave ice pillars that block you and shots;
  // phase 2 the floor cracks into freezing water; phase 3 snow walls close in and the floor turns slippery.
  // Signature WALL SLAM: a roll or slide that hits a wall or pillar shakes the cave: icicles fall near the impact and it is
  // dazed 1.5 s.
  //   Curl-roll x3: curls into a snowball and rolls three times; each roll skids 0.4 s and re-aims (the lane follows you until
  //     0.2 s before); the third is faster.
  //   Belly slide (enraged: three in a row), icicles, boulder (every third is a huge white block: parry it back and it stuns him 2 s).
  //   Phase 2: rolling snowballs (land, then roll on and grow), ice breath (a cone; caught = SNOWMAN, encased 1 s, mash out).
  //   Phase 2-3: floor crack.
  yeti: {
    scale: 2, r: 56, h: 170, enrageSeq: "atk-enrage", wcol: "rgba(215,235,255,.95)", hw: 40, hh: 14, spd: 80, phases: [.66, .33], pace: 1.25, idle: [1.1, .95, .8],
    ms: { dormant: 750, idle: 220, move: 150 }, punish: ["slide", "breath"],
    always: (b, dt) => yetiArena(b, dt),
    dmgMul: (b, o) => { if (o.refl && !o.peek && b.bigRefl) { b.bigRefl = 0; b.stagger = Math.max(b.stagger || 0, 2); popText(b.x, b.y - b.h - 20, "STUNNED!", "#ffe27a", true) } return 1 },
    onPhase: (b, n) => { if (n === 2) toastMsg("The ice cracks under the Yeti's weight!"); if (n === 3) { b.wall = { r: 560, tk: 0 }; toastMsg("A whiteout closes in. The floor turns to ice!") } },
    atk: {
      icicle: { seq: "atk-icicle", stages: (b, a) => stdA(b, a, .45, .4, .2, .2, .9), rng: [0, 800], cd: 5, w: 3, next: b => b.phase === 3 ? "slide" : null, strike: b => { snd("boss-roar", { rate: 1.1, vol: .5 }); shake(.4); bfx(b, "fx-snow", b.x, b.y, { ms: 60, s: 1.6 }); let w = 0; for (let i = 0; i < nPh(b, [4, 5, 6]) + coop(b); i++) bq(b, w += rand(.12, .28), () => { const q = i % 2 ? { x: BT.x + rand(-180, 180), y: BT.y + rand(-130, 130) } : ahead(.8, .8, 25); icicleAt(b, q.x, q.y) }) } },
      // Curl-roll x3: each roll skids, re-aims and goes again; walls and pillars stop it with a WALL SLAM.
      roll: { seq: "atk-roll", rng: [120, 750], cd: 6, w: 3, held: 0, stages: (b, a) => { const s = [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }]; for (let i = 0; i < 3; i++) s.push({ f: 1, d: .4, tell: 1, face: 1, ev: "rollAim", tick: (b, a) => { if (.4 / a.spd - a.st > lockT(b)) aimLane(b, a, 520, BT) } }, { f: [2, 3], cyc: .07, d: .75, ev: "rollGo", tick: yetiRoll, n: i }); s.push({ f: [4, 5], d: 1.1, rec: 1 }); return s },
        rollAim: (b, a) => { aimLane(b, a, 520, BT); a.hit = 0; snd("boss-roar", { rate: 1.6, vol: .3 }) }, rollGo: (b, a) => { a.n3 = a.stages[a.si].n === 2; snd("sand-rumble", { rate: 1.6, vol: .5 }) } },
      // Pillar slide: a belly-slide that bounces off pillars (and breaks them). Roll sideways. Enraged: three in a row.
      slide: { seq: "atk-slide", rng: [120, 700], cd: 4, w: 3, next: b => b.enraged && (b.slides = (b.slides || 0) + 1) < 3 ? "slide" : (b.slides = 0, b.phase === 3 && b.hist[1] === "icicle" ? "crack" : null), stages: () => runSt(.3, 1.3, 1.0), aim: (b, a) => { aimLane(b, a, 600); a.bounces = 0 }, run: yetiSlide, strike: () => snd("boss-roar", { rate: 1.3, vol: .6 }) },
      // Boulder: parry it back and it hurts him. Every third is a huge white block: parried back, it stuns him 2 s.
      boulder: { seq: "atk-boulder", eseq: "atk-eboulder", stages: (b, a) => stdA(b, a, .3, .4, .12, .12, .8), rng: [140, 650], cd: 3, w: 2, multi: 1, tg: (b, a) => { const p = bFront(b, a.seq, 2, .7); return { shape: "line", x: p.x, y: p.y + 24, ang: aimAt(a, () => leadAng(p.x, p.y, 280, .5)), len: 560, w: 52 } },
        strike: (b, a) => { const p = bFront(b, a.seq, 2, .7), big = (b.bn = (b.bn || 0) + 1) % 3 === 0; snd("swing-heavy", { rate: .5 }); if (big) b.bigRefl = 1;
          for (let k = 0; k < (big ? 1 : nPh(b, [1, 2, 2])); k++) bq(b, k * .38, () => bshot(b, "fx-boulder", p.x, p.y, k ? leadAng(p.x, p.y, 280) : aimAt(a, () => leadAng(p.x, p.y, 280)), big ? 230 : 280, { r: big ? 34 : 22, dmg: b.atk * (big ? 1.6 : 1.3), dmgMult: big ? 2 : 1.4, life: 3.5, bounce: 1, reflect: true, col: big ? "#ffffff" : "#dff4ff", bfx: { rot: "spin", s: big ? 1.6 : 1 }, onGone: q => bfx(b, "fx-boulder-shatter", q.x, q.y, { ms: 70, s: 1.3 }) })) } },
      // Rolling snowballs (phase 2): lobbed; each lands on a shadow, then rolls on in a straight line and grows.
      lob: { seq: "atk-lob", ph: 2, stages: (b, a) => stdA(b, a, .35, .3, .12, .15, .8), rng: [100, 800], cd: 6, w: 2, multi: 1,
        strike: (b, a) => { const p = bFront(b, a.seq, 2, .6); snd("swing", { rate: .6 }); for (let i = 0; i < 3 + coop(b); i++) { const q = i ? spotNear(BT.x, BT.y, 60, 200) || BT : ahead(.7, .8); lobTo(b, p.x, p.y - 30, q.x, q.y, .7 + i * .12, 120, "fx-boulder", l => { areaHit(b, l.tx, l.ty, 40, .8); snd("boss-slam", { rate: 1.6, vol: .4 }); const g = Math.atan2(l.ty - p.y, l.tx - p.x); bshot(b, "fx-boulder", l.tx, l.ty - 20, g, 210, { r: 16, grow: 34, life: 2.6, reflect: false, bounce: 1, col: "#ffffff", dmg: b.atk * .8, bfx: { rot: "spin", s: .8 } }) }, "#ffffff", 40) } } },
      // Ice breath (phase 2): a cone that follows you late; caught = SNOWMAN, encased 1 s.
      breath: { seq: "atk-breath", ph: 2, stages: (b, a) => stdA(b, a, .4, .35, .1, .4, .9), rng: [0, 380], cd: 6, w: 2, multi: 1,
        tg: (b, a) => ({ shape: "cone", x: b.x, y: b.y, ang: aimAt(a, () => angTo(b.x, b.y)), half: .5, r: 360, col: "200,235,255" }),
        strike: (b, a) => { const q = aimAt(a, () => angTo(b.x, b.y)); snd("fire-breath", { rate: .6, vol: .9 }); for (let i = 0; i < 16; i++) { const g = q + rand(-.5, .5), v = rand(300, 500); part({ x: b.x, y: b.y - 60, vx: Math.cos(g) * v, vy: Math.sin(g) * v * .75, life: .6, size: 8, col: pick(["#ffffff", "#dff4ff", "#bfe6ff"]), a: .8 }) }
          linger(b, .3, () => { if (P.dead || dist(b.x, b.y, P.x, P.y) > 360 || Math.abs(angDiff(Math.atan2(P.y - b.y, P.x - b.x), q)) > .5) return; const h = hurtPlayer(b.atk * .8, { x: b.x, y: b.y, noJump: 1 }, "area"); if (h === true && !P.pin && !P.dead) { popText(P.x, P.y - 90, "SNOWMAN!", "#dff4ff", true); pinHero(b, { dur: 1, need: 6 }) } return h }) } },
      // Floor crack (phase 2): a ground pound cracks the ice under red marks into freezing water. In phase 3 it ends the combo with a long pant.
      crack: { seq: "atk-crack", eseq: "atk-ecrack", ph: 2, stages: (b, a) => stdA(b, a, .4, .4, .12, .2, b.phase === 3 ? 1.5 : 1.0), rng: [0, 800], cd: 5, w: 2, strike: b => crackFloor(b) }
    }
  }
};

BCFG.boar2 = BCFG.boar3 = BCFG.boar; BCFG.wraithclone = BCFG.wraith; // extra bodies fight like the lead
Object.assign(BCFG, NB.cfg); // Forgemaster, Storm Stag, Sand Pharaoh, 2011 Keys (js/newbosses.js)
if (typeof NB2 !== "undefined") Object.assign(BCFG, NB2.cfg); // Honk Lord, Glass Widow, Penitent Ashknight, Pale Hierophant (js/darkbosses.js)

const BEV = {}; // shared special events (filled per boss below); a def's own handler wins

/* ---------- v2: levels, and the fight rules every boss shares ----------
   Map plan (vault World/Map-Plan-Four-Provinces.md): 16 bosses, 4 per province, with levels. HP and damage come from the level,
   matched to the RPG hero curve (HP = 100 + 5/level + 4 per VIT, 3 points a level): a normal hit is about a fifth of the hero's
   HP at the boss's level, a heavy one a third. Multi-body fights split the HP (share). The Boars teach: 80 % damage. */
// SURVIVOR INHERITS: in grief the King throws the Queen's boomerangs from his horn.
BCFG.scarabking.atk.boomerang = Object.assign({}, BCFG.scarab.atk.boomerang, { ph: 2, can: b => !!b.grief });
const BLV = { boar: 2, boar2: 2, boar3: 2, stag: 3, mushroom: 4, goose: 5, scarab: 7, scarabking: 7, sandworm: 8, widow: 9, pharaoh: 10,
  golem: 12, ashknight: 13, forge: 14, dragon: 15, yeti: 17, wraith: 18, wraithclone: 18, hierophant: 19, keys: 20 };
const BSHARE = { boar: .5, boar2: .5, boar3: .5, scarab: .6, scarabking: .6, wraithclone: 0 }, BDMG = { boar: .8, boar2: .8, boar3: .8 };
const lvHp = L => Math.round(1000 * Math.pow(1.1, L - 2) / 10) * 10, lvAtk = L => Math.round(20 + 3.2 * L);
for (const b of BOSSES) { const L = BLV[b.id]; if (!L) continue; b.lv = L; b.tier = clamp(Math.ceil(L / 4), 1, 5);
  if (!b.clone) b.mhp = Math.max(1, Math.round(lvHp(L) * (BSHARE[b.id] ?? 1))); b.atk = Math.round(lvAtk(L) * (BDMG[b.id] || 1)) }

// Every boss fights by the v2 rules (Design/Boss-Movesets-v2.md, section 2; js/game.js bossV2): jump clears only low waves, only
// white shots are parried by a swing, 0.45 s i-frames, heavy hits stagger. On top, the controller gives every boss:
//   LATE TRACKING  a move's danger shapes follow the target until lockT before the hit (0.2 s; 0.15 s enraged or in co-op)
//   HELD TIMING    the big moves have a second, held timing (+0.3 s; a low growl and an early glint tell them apart)
//   DODGE PUNISH   a hero who dashed through a strike may get the boss's fast follow-up (punish: [moves]) aimed at the dash end
//   LASTING HITS   ground blasts and sweeps stay live 0.22 s, longer than one dash's i-frames
//   GAP CLOSER     a boss far from its target lunges in (close) instead of walking for seconds
//   WEAPONS        tags of the hero's weapon (COMBAT: gear.tags) in GEAR.WEAK / cfg.weak deal more (weakMul), cfg.vs adds specials
for (const [id, c] of Object.entries(BCFG)) { c.v2 = 1;
  if (!c.noWalk && !c.noClose && c.atk && !c.atk.close) c.atk.close = { seq: "move", quick: 1, rng: [430, 1000], cd: 3.2, w: 1.2, held: 0, stages: () => [{ f: 0, d: .28, tell: 1, face: 1, ev: "closeTell" }, { f: [1, 2, 3], cyc: .06, d: .34, ev: "closeGo", tick: closeTick }, { f: 0, d: .12 }] } }
BEV.closeTell = (b, a) => { snd("jump", { rate: .6, vol: .5 }); for (let i = 0; i < 8; i++) part({ x: b.x - b.face * 20, y: b.y, vx: -b.face * rand(40, 140), vy: -rand(20, 70), life: .45, size: 6, col: pick(["#d8c8a0", "#9c8a7a"]) }) };
BEV.closeGo = (b, a) => { const q = ahead(.3, .6); a.ang = Math.atan2(q.y - b.y, q.x - b.x); a.goal = Math.max(0, dist(b.x, b.y, q.x, q.y) - 190) };
function closeTick(b, a, dt) { const s = Math.min(a.goal, 760 * dt); a.goal -= s; if (moveEnt(b, Math.cos(a.ang) * s, Math.sin(a.ang) * s)) a.goal = 0; if (Math.random() < .6) part({ x: b.x, y: b.y - 4, vx: rand(-30, 30), vy: -rand(10, 40), life: .35, size: 6, col: "#cdbfa8", a: .7 }) }
const coop = b => crowd(b) - 1; // extra players in this fight
const lockT = b => b.enraged || coop(b) ? .15 : .2;
// Re-aims the move's danger shapes while the warning is far from over (aimAt values are fresh each frame until the lock).
function retrack(b, a) {
  a.aimFor = null; const L = [].concat(a.def.tg(b, a) || []);
  if (a.def.multi && b.xT) for (const t of b.xT) { const o = BT; BT = t; try { L.push(...[].concat(a.def.tg(b, a, t) || [])) } finally { BT = o } }
  L.forEach((o, i) => { const h = a.tgH[i]; if (h && !h.own) for (const k of ["x", "y", "ang", "x1", "y1"]) if (o[k] !== undefined) h[k] = o[k] });
}
const heldP = (b, d) => d.held === 0 || (b.id.startsWith("boar") && b.phase < 2) ? 0 : (d.held ?? (b.phase > 1 ? .25 : .15)) + .05 * coop(b);
// spent: the hero used its last dash charge on this dodge (2 charges, refill 0.5 s after the last dash: js/game.js DASH),
// so the follow-up lands inside the refill window. That is the read against dash spam now that stamina is gone.
function punishP(b, spent) { return b.id.startsWith("boar") && b.phase < 2 ? 0 : Math.min(.95, [.3, .45, .55][Math.min(3, b.phase) - 1] + (b.enraged ? .15 : 0) + .15 * coop(b) + (spent ? .3 : 0)) }
// Damage multiplier from the hero's weapon tags (o.tags from js/game.js, else gear.tags()): +15 % per weak tag, at most +30 %.
function weakMul(b, o) {
  const tags = (o && o.tags) || (typeof gear !== "undefined" && gear.tags ? gear.tags() : []); if (!tags.length) return 1;
  const weak = b.cfg.weak || (typeof GEAR !== "undefined" && GEAR.WEAK && GEAR.WEAK[b.id.replace(/\d$/, "").replace("clone", "")]) || [];
  let m = 1 + Math.min(.3, .15 * tags.filter(t => weak.includes(t)).length);
  if (b.cfg.vs) for (const t of tags) if (b.cfg.vs[t]) m *= b.cfg.vs[t](b, o) || 1;
  return m;
}
const wHas = t => typeof gear !== "undefined" && gear.has ? gear.has(t) : false;

/* ---------- Golem ---------- */
// 12-frame attack rows (Eldest Souls study): c1-c3 anticipation, c4-c6 held tell (c5 glints), c7 strike, c8-c9 impact held, c10-c12 recovery.
const std12 = (t1, t2, s, f, r) => [{ f: [0, 1, 2], d: t1, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: t2, tell: 1, face: 1, ev: "hold" }, { f: 6, d: s, live: 1, ev: "strike" }, { f: [7, 8], d: f, live: 1, ev: "follow" }, { f: [9, 10, 11], d: r, rec: 1, ev: "recover" }];
// std12 on 12-frame art (v2), std on today's 6-frame rows: same timings, so new art drops in with no code change.
const stdA = (b, a, ...t) => (bCount(b.id, a.seq) >= 12 ? std12 : std)(...t);
// A hit that stays live for dur s (longer than one dash's i-frames): fn runs every frame until it lands (returns truthy).
function linger(b, dur, fn) { const run = () => { LING++; try { return fn() } finally { LING-- } }; if (run()) return; BFX.push({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: dur, owner: b, follow: e => { if (!e.done && run()) e.done = 1 }, draw: () => { } }) }
const segHit = (b, x0, y0, x1, y1, w, mult) => { if (!P.dead && segDist(P.x, P.y, x0, y0, x1, y1) < w) { const h = hurtPlayer(b.atk * mult, { x: P.x, y: P.y, noJump: 1 }, "area"); if (h) b.hitAt = b.clock; return h } };
// Magma fist crack: glows along the line, erupts (live 0.3 s); with steam, pale jets burst along the same line 0.6 s later.
function lavaCrack(b, x, y, ang, len, steam) {
  const warn = b.phase > 1 ? .55 : .7, x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, n = Math.round(len / 105);
  telegraph(b, { shape: "line", x, y, ang, len, w: 34, t: warn, snd: 0, glint: 0 });
  for (let i = 0; i < n; i++) { const k = (i + .5) / n; bfx(b, "fx-crack", lerp(x, x1, k), lerp(y, y1, k), { ground: true, rot: ang, face: 1, s: 1, life: warn + 1.2, frame: e => e.t < warn ? 1 + Math.floor(e.t / .09) % 3 : e.t < warn + .6 ? 4 : 5 }) }
  bq(b, warn, () => { snd("fireball-explode", { rate: 1.1, vol: .5 }); shake(.25);
    for (let i = 0; i <= n; i++) { const k = i / n; bfx(b, "fx-splash", lerp(x, x1, k), lerp(y, y1, k) - 18, { ms: 55, s: .55 }) }
    linger(b, .3, () => segHit(b, x, y, x1, y1, 25, .8));
    if (steam) { telegraph(b, { shape: "line", x, y, ang, len, w: 30, t: .6, snd: 0, glint: 0, col: "255,240,220" });
      bq(b, .6, () => { snd("fire-breath", { rate: 1.6, vol: .4 }); for (let i = 0; i < n; i++) { const k = (i + .5) / n; bfx(b, "fx-steamjet", lerp(x, x1, k), lerp(y, y1, k), { ms: 65, s: .9 }) } linger(b, .3, () => segHit(b, x, y, x1, y1, 23, .5)) }) } });
}
// Double slam beats: left fist (side -1), right fist (+1), both (0).
const slamSpot = (b, a) => ({ x: b.x + b.face * 72, y: b.y + a.side * 30 });
function slamMark(b, a, t) { const p = slamSpot(b, a); telegraph(b, { x: p.x, y: p.y, r: 62, t: t + .03 }) }
// Magma rows: 5 rows of eruptions, each 9 wide with a 2-wide gap that drifts at most one step per row, so a path through exists.
function magmaRows(b) {
  const q = angTo(b.x, b.y), dx = Math.cos(q), dy = Math.sin(q) * .75, px = -Math.sin(q), py = Math.cos(q) * .75; let gap = Math.floor(rand(2, 6));
  snd("boss-slam", { rate: .7 }); shake(.5);
  for (let r = 0; r < 5; r++) { gap = clamp(gap + pick([-1, 0, 1]), 0, 7); const g = gap;
    bq(b, r * .32, () => { for (let j = 0; j < 9; j++) { if (j === g || j === g + 1) continue; const x = b.x + dx * (110 + r * 88) + px * (j - 4) * 76, y = b.y + dy * (110 + r * 88) + py * (j - 4) * 76; if (!walkable(x, y)) continue;
      bmark(b, x, y, 40, .75, () => { linger(b, .25, () => areaHit(b, x, y, 40, .9)); bfx(b, "fx-splash", x, y - 18, { ms: 55, s: .6 }); part({ x, y: y - 20, vy: -160, life: .5, size: 10, col: "#ff8a3a", add: 1 }) }, "rgba(255,70,70,.5)") } snd("fire-breath", { rate: 1.4, vol: .35 }) });
  }
}
// Meteor: a rock falls on a growing shadow. track: the shadow follows the target until 0.25 s before it lands.
function golemMeteor(b, x, y, track) {
  const L = .95, tgt = BT;
  const m = bmark(b, x, y, 56, L, h => { shake(.3); snd("fireball-explode", { rate: .8, vol: .6 }); bfx(b, "fx-impact", h.x, h.y, { ms: 70, s: .9, ground: true }); linger(b, .25, () => areaHit(b, h.x, h.y, 56, .9)); bpool(b, h.x, h.y, null, 40, 3, b.atk * .3, { fill: "rgba(255,110,40,.5)", cols: ["#ffb86a", "#ff5a2a"], bfx: null, lava: 1 }) }, "rgba(255,70,70,.5)");
  if (track) m.at = h => { if (h.life - h.t > .25 && !tgt.dead) { h.x = lerp(h.x, tgt.x, .12); h.y = lerp(h.y, tgt.y, .12) } };
  BFX.push({ id: b.id, seq: "fx-meteor", x, y, t: 0, life: L, vx: 0, vy: 0, owner: b, s: 1, face: 1, follow: e => { e.x = m.x; e.y = m.y - 560 * (1 - e.t / L) }, frame: e => Math.floor(e.t / .07) % 4, ms: 70 });
}
function crackArmour(b) { if (b.crackT <= 0) { popText(b.x, b.y - b.h - 20, "CORE COOLED!", "#cfd8e0", true); shake(.4); snd("boss-slam", { rate: 1.4 }); burst(b.x, b.y - b.h * .5, 24, ["#6d5466", "#9c7a8c", "#cfd8e0"], 320, .6, 7) } b.crackT = 4 }
// A bounce stops the run for a beat and shows the new lane, so a ricochet is telegraphed like the first run.
function bounceTg(b, a, len) { a.wait = .35; a.lx = undefined; /* the first lane is spent: the ricochet shows its own */ b.face = Math.cos(a.ang) < 0 ? -1 : 1; telegraph(b, { shape: "line", x: b.x, y: b.y - 10, ang: a.ang, len, w: (b.r + 16) * 2, t: .35, snd: 0 }) }
function rollTick(b, a, dt) {
  if ((a.wait = (a.wait || 0) - dt) > 0) return;
  b.rot += b.face * 14 * dt; const sp = 470, vx = Math.cos(a.ang) * sp * dt, vy = Math.sin(a.ang) * sp * dt;
  const hx = moveEnt(b, vx, 0), hy = moveEnt(b, 0, vy);
  if ((a.dust = (a.dust || 0) - dt) <= 0) { a.dust = .08; part({ x: b.x, y: b.y - 4, vx: rand(-40, 40), vy: -rand(20, 60), life: .4, size: 7, col: pick(["#9c7a8c", "#6d5466", "#ffb86a"]) }) }
  if (!a.hit && dist(b.x, b.y, P.x, P.y) < b.r + 16) { const r = hurtPlayer(b.atk * 1.2, b); if (r) a.hit = 1; if (r === "parry") return } // the parry already staggered it
  if (hx || hy) { a.bounces = (a.bounces || 0) + 1; shake(.4); snd("boss-slam", { rate: 1.3, vol: .6 }); burst(b.x, b.y - 30, 12, ["#ffffff", "#ffb86a"], 220, .4, 5); if (a.bounces > 2) return jumpStage(b, a, 3); if (hx) a.ang = Math.PI - a.ang; if (hy) a.ang = -a.ang; a.hit = 0; bounceTg(b, a, 500) }
}

/* ---------- Dragon ---------- */
BEV.hop = (b, a) => { const q = ahead(.4, rand(0, 1), 25), tx = q.x, ty = q.y; snd("jump", { rate: .7 }); bjump(b, tx, ty, .5 * (a.hopK || 1) / a.spd, 110, () => { shake(.45); snd("boss-slam", { rate: 1.3 }); bfx(b, "fx-stars", b.x, b.y - 20, { ms: 45 }); areaHit(b, b.x, b.y, b.r * 1.4 - 8, 1); /* = the landing mark (bjump r * 1.4; areaHit adds 8) */ bwave(b, b.x, b.y, "fx-shockwave", { sp: 260 }) }) };
BEV.grabUp = (b, a) => { snd("jump", { rate: .5 }); a.sx = b.x; a.sy = b.y; a.tx = BT.x; a.ty = BT.y; a.air = 0; a.mark = bmark(b, BT.x, BT.y, 64, 1.2 / a.spd, null, "rgba(255,90,40,.5)"); burst(b.x, b.y, 16, ["#ffb86a", "#6d5466"], 220, .5, 6) };
function grabAir(b, a, dt) { // the shadow (mark) chases the hero until 0.6 s before landing, then locks
  const D = 1.2 / a.spd; a.air += dt; const k = Math.min(1, a.air / D);
  if (D - a.air > lockT(b) + .05) { const f = 1 - Math.exp(-6 * dt); /* v2: follows until 0.2-0.25 s before it lands */ a.tx = lerp(a.tx, BT.x, f); a.ty = lerp(a.ty, BT.y, f) }
  a.mark.x = a.tx; a.mark.y = a.ty; b.x = lerp(a.sx, a.tx, k); b.y = lerp(a.sy, a.ty, k); b.z = Math.sin(Math.PI * k) * 210; b.face = a.tx < a.sx ? -1 : 1;
}
BEV.grabLand = (b, a) => {
  b.z = 0; shake(.7); snd("boss-slam"); burst(b.x, b.y, 20, ["#ffb86a", "#6d5466", "#ffffff"], 260, .5, 6);
  if (!P.dead && !P.pin && P.iframes <= 0 && P.z < 30 && edist(b.x, b.y, P.x, P.y) < 72) { // caught: inside the drawn landing mark (r 64 ellipse)
    b.x = P.x - b.face * 34; popText(P.x, P.y - 90, "GRABBED!", "#ff7a5a", true); snd("boss-roar", { rate: 1.2, vol: .6 });
    pinHero(b, { dur: 1.5, need: 9, escape: () => { b.stagger = .8; tossHero(angTo(b.x, b.y), 60, 120) }, done: () => grabFinish(b) });
  } else { a.miss = 1; if (b.phase > 1) bwave(b, b.x, b.y, "fx-meteor-hit", { sp: 280, dmg: b.atk * .7, bfx: null }) }
};
BEV.grabHold = (b, a) => { if (a.miss) { a.stages[a.si + 1] = Object.assign({}, a.stages[a.si + 1], { d: 1.5 * a.rspd }); jumpStage(b, a, a.si + 1) } }; // a miss: open for 1.5 s
function grabHoldTick(b, a) { if (!P.pin || P.pinS.b !== b) jumpStage(b, a, a.si + 1) }
function grabFinish(b) {
  holdHit(b, 2); snd("swing-heavy", { rate: .5 }); shake(.6);
  if (b.phase < 2 || P.dead) return tossHero(angP(b.x, b.y), 140, 260);
  // Phase 2+: it flies up with you and drops you across the arena (into the lava in phase 3, if it can).
  const lava = HAZ.filter(h => h.lava && h.from === b && walkable(h.x, h.y)), q = lava.length ? pick(lava) : spotNear(b.hx, b.hy, 200, 340) || { x: b.x, y: b.y };
  const sx = b.x, sy = b.y; pinHero(b, { dur: .9, hold: s => { const k = s.t / s.dur; b.x = lerp(sx, q.x, k); b.y = lerp(sy, q.y, k); b.z = Math.sin(Math.PI * k) * 170; P.x = b.x; P.y = b.y + 4; P.z = b.z }, done: () => { b.z = 0; P.z = 40; P.vz = 0; holdHit(b, 1.2); snd("boss-slam"); shake(.6) } });
}
function sweepTick(b, a, dt) { // fire stream swings from a0 to a1: sprites for the eye, a cone check for damage
  const m = bFront(b, a.seq, 2, .95), k = clamp(a.st / (1.1 / a.spd), 0, 1); a.ang = lerp(a.a0, a.a1, k);
  if ((a.fp = (a.fp || 0) - dt) <= 0) { a.fp = .14; const x = m.x + Math.cos(a.ang) * 210, y = m.y + 40 + Math.sin(a.ang) * 150; if (walkable(x, y)) bpool(b, x, y, null, 36, 2, b.atk * .35, { fill: "rgba(255,120,40,.45)", cols: ["#ffb86a", "#ff5a2a"], bfx: null, delay: .25 }) } // the fan's fire stays on the floor 2 s
  if ((a.fx = (a.fx || 0) - dt) <= 0) { a.fx = .06; const v = 380; bfx(b, "fx-breath", m.x, m.y, { ms: 60, loop: 1, life: .55, vx: Math.cos(a.ang) * v, vy: Math.sin(a.ang) * v, rot: b.face > 0 ? a.ang : a.ang - Math.PI, s: 1.1, fade: .2 }) }
  if ((a.tk = (a.tk || 0) - dt) <= 0 && dist(m.x, m.y, P.x, P.y - 20) < 260 && Math.abs(angDiff(Math.atan2(P.y - 20 - m.y, P.x - m.x), a.ang)) < .22) { a.tk = .3; hurtPlayer(b.atk * .7, { x: m.x, y: m.y, noJump: 1 }, "unparryable") }
}
function gustTick(b, a, dt) {
  const d = dist(b.x, b.y, P.x, P.y); if (d < 560 && !P.pin) { const q = angP(b.x, b.y); moveEnt(P, Math.cos(q) * 150 * dt, Math.sin(q) * 150 * dt) }
  if (Math.random() < .8) { const q = angTo(b.x, b.y) + rand(-.5, .5); part({ x: b.x + Math.cos(q) * rand(40, 300), y: b.y - rand(10, 80) + Math.sin(q) * rand(40, 200), vx: Math.cos(q) * 520, vy: Math.sin(q) * 520, life: .3, size: 3, col: "#fff2e0", kind: "spark", add: 1 }) }
}
BEV.skyUp = b => { snd("boss-roar", { rate: 1.1, vol: .7 }); shake(.4); burst(b.x, b.y, 24, ["#ffb86a", "#6d5466"], 300, .6, 7) };
BEV.diveWarn = (b, a) => { // a shadowed lane across the arena through the hero; it follows the hero until 0.4 s before the dive
  const g = rand(0, 6.283), c = Math.cos(g), s = Math.sin(g) * .75, life = .85 / a.spd, set = q => { a.l0 = { x: q.x - c * 440, y: q.y - s * 440 }; a.l1 = { x: q.x + c * 440, y: q.y + s * 440 } }; set(ahead(.4, .6)); a.hitD = 0;
  telegraph(b, { shape: "line", x: a.l0.x, y: a.l0.y, x1: a.l1.x, y1: a.l1.y, w: 130, t: life, glint: 0, at: h => { if (h.life - h.t > .4) { set(ahead(.3, .5)); Object.assign(h, { x: a.l0.x, y: a.l0.y, x1: a.l1.x, y1: a.l1.y }) } } });
};
BEV.diveGo = (b, a) => { b.x = a.l0.x; b.y = a.l0.y; b.z = 60; b.face = a.l1.x < a.l0.x ? -1 : 1; snd("fire-breath", { rate: 1.4, vol: .7 }) };
function diveTick(b, a) {
  const k = clamp(a.st / (.32 / a.spd), 0, 1); b.x = lerp(a.l0.x, a.l1.x, k); b.y = lerp(a.l0.y, a.l1.y, k); b.z = 60;
  part({ x: b.x, y: b.y - 60, vx: rand(-40, 40), vy: rand(-40, 40), life: .4, size: 8, col: pick(["#ffb86a", "#ff7a3a"]), add: 1 });
  if (!a.hitD && !P.dead && dist(b.x, b.y, P.x, P.y) < 72) { a.hitD = 1; hurtPlayer(b.atk * 1.3, { x: b.x, y: b.y, noJump: 1 }, "unparryable") }
}
BEV.diveLand = b => { b.z = 0; if (!walkable(b.x, b.y)) { b.x = b.hx; b.y = b.hy } shake(.6); snd("boss-slam"); areaHit(b, b.x, b.y, 80, 1); bImpact(b, b.x, b.y, 1.4, ["#ffb86a", "#6d5466", "#3a2a30"]); bfx(b, "fx-divehit", b.x, b.y - 30, { ms: 90 }); burst(b.x, b.y, 20, ["#ffb86a", "#6d5466"], 260, .5, 6) };
// Furnace heat: fire moves heat the chest; full heat in phase 3 forces the supernova. Scorched heroes burn here too.
function heatUp(b, n) { const h0 = b.heat || 0; b.heat = Math.min(100, h0 + n); if (h0 < 50 && b.heat >= 50) popText(b.x, b.y - b.h - 20, "FURNACE HEAT 50%", "#ffb86a", true); if (h0 < 100 && b.heat >= 100) popText(b.x, b.y - b.h - 20, b.phase > 2 ? "FURNACE FULL! FIND COVER" : "FURNACE FULL", "#ff5a2a", true) }
function dragonVent(b) { b.heat = Math.max(0, (b.heat || 0) - 25); b.stagger = Math.max(b.stagger || 0, 1.2); popText(b.x, b.y - b.h - 20, "VENTED!", "#cfd8e0", true); snd("fire-breath", { rate: .5, vol: .6 }); if (b.state === "fight") obsidian(b, spotNear(b.hx, b.hy, 160, 320)) }
function obsidian(b, q) { if (!q) return; b.props ||= []; if (b.props.filter(o => o.kind === "obsidian" && !o.gone).length >= 6) return; b.props.push({ x: q.x, y: q.y, r: 30, kind: "obsidian", seed: rand(0, 6), draw: drawObsidian }); bImpact(b, q.x, q.y, .6, ["#3a2a30", "#6d5466", "#ff7a3a"]) }
function drawObsidian(b, o) { shadow(o.x, o.y, 34, .35); const x = Math.round(o.x), y = Math.round(o.y), R = (c, a, q, w, h) => { cx.fillStyle = c; cx.fillRect(x + a, y + q, w, h) }; R("#1e1418", -28, -34, 56, 34); R("#3a2a30", -22, -46, 40, 16); R("#5a4450", -16, -44, 12, 6); R("#ff7a3a", -4, -10, 8, 2) }
function dragonHeat(b, dt) {
  b.cfg.filter = b.heat >= 50 && b.state === "fight" ? `brightness(${1 + (b.heat - 50) / 250})` : undefined; propsBlock(b);
  if (b.heat >= 100 && b.phase > 2 && b.state === "fight" && !b.act && b.mode === "idle" && !b.follow && !(b.stagger > 0)) b.nextK = "nova";
  if (P.scorchT > 0 && (P.scorchT -= dt) > 0 && !P.dead && (P.scorchTk = (P.scorchTk || 0) - dt) <= 0) { P.scorchTk = .5; const d = Math.max(1, Math.round(P.scorchK || 3)); me.hp -= d; popText(P.x, P.y - 70, "-" + d, "#ff9a3a"); part({ x: P.x, y: P.y - 40, vy: -80, life: .4, size: 5, col: "#ff9a3a", add: 1 }); if (me.hp <= 0) playerDie() }
}
BEV.novaUp = b => { snd("boss-roar", { rate: .6, vol: 1.2 }); shake(.6); b.heat = 0; for (let i = 0; i < 3; i++) obsidian(b, spotNear(b.hx, b.hy, 170, 340)); toastMsg("SUPERNOVA: hide behind the obsidian!") };
BEV.novaCount = b => { for (const k of [0, 1, 2]) bq(b, k, () => { popText(b.hx, b.hy - 200, String(3 - k), "#ff5a2a", true); snd("telegraph", { rate: 1 - k * .15, vol: 1 }); shake(.2) }); telegraph(b, { x: b.hx, y: b.hy, r: 900, t: 3, snd: 0, col: "255,120,40" }) };
BEV.novaBoom = b => { flash(.6, "#ffb86a"); shake(1); hitstop(.1); snd("fireball-explode", { rate: .5, vol: 1.4 }); ring(b.hx, b.hy, 30, 900, "#ffd27a", .7, 10);
  const covered = (b.props || []).some(o => o.kind === "obsidian" && !o.gone && dist(o.x, o.y, b.hx, b.hy) < dist(P.x, P.y, b.hx, b.hy) && segDist(o.x, o.y, b.hx, b.hy, P.x, P.y) < o.r + 8);
  if (!P.dead && !covered && dist(P.x, P.y, b.hx, b.hy) < 1100) { P.iframes = 0; hurtPlayer(stats().mhp * .65 * (50 + stats().def) / 50, { x: b.hx, y: b.hy, noJump: 1 }, "unparryable") } };
BEV.novaLand = b => { b.x = b.hx; b.y = b.hy; b.z = 0; bImpact(b, b.x, b.y, 1.4) };
function drawLane(h) { const k = h.t / h.life; cx.save(); cx.strokeStyle = `rgba(40,10,30,${.25 + .35 * k})`; cx.lineWidth = h.w; cx.beginPath(); cx.moveTo(h.x0, h.y0); cx.lineTo(h.x1, h.y1); cx.stroke(); cx.strokeStyle = "rgba(255,90,60,.7)"; cx.lineWidth = 3; cx.setLineDash([14, 10]); cx.stroke(); cx.restore() }

/* ---------- Boar ---------- */
// Solid props: push the hero out, stop every flying shot (yours too).
function propsBlock(b) {
  for (const o of b.props || []) { if (o.gone) continue;
    const d = dist(P.x, P.y, o.x, o.y); if (d < o.r + 10 && d > 0 && P.z < 30) { const k = (o.r + 10 - d) / d; moveEnt(P, (P.x - o.x) * k, (P.y - o.y) * k) }
    for (const p of PROJ) if (!p.lob && p.life > 0 && dist(p.x, p.y + 24, o.x, o.y) < o.r + p.r) { p.life = 0; burst(p.x, p.y, 6, ["#ffffff", "#dff4ff"], 140, .25, 3) }
  }
}
function boarRun(b, a, dt) {
  if (b.enraged && !a.turned && a.st > .3) { a.turned = 1; const g = angTo(b.x, b.y); a.ang += clamp(angDiff(g, a.ang), -.61, .61); a.lx = undefined; b.face = Math.cos(a.ang) < 0 ? -1 : 1; snd("boss-roar", { rate: 2, vol: .4 }); burst(b.x, b.y - 10, 12, ["#d8c8a0", "#ffffff"], 220, .35, 5) } // enraged: one turn toward you
  const r = runStep(b, a, dt, 560, 1.2, ["#b8d79a", "#d8c8a0"]); if (r === "parry") { endAct(b, true); return boarFlip(b) }
  if (b.phase > 2 && (a.trail = (a.trail || 0) - dt) <= 0) { a.trail = .09; bpool(b, b.x, b.y, null, 22, 3, b.atk * .3, { fill: "rgba(90,140,50,.45)", cols: ["#8ac86a", "#5a8a3a"], bfx: null }) } // thorn trail
  for (let i = b.mines.length - 1; i >= 0; i--) { const m = b.mines[i]; if (dist(b.x, b.y, m.x, m.y) < 60) { b.mines.splice(i, 1); bshot(b, "fx-thorn", m.x, m.y - 10, towardP(b, m.x, m.y - 10), 330, { r: 9, bfx: { rot: "spin" } }) } } // launched quills
  if (r === "wall") jumpStage(b, a, a.stuckI) // tusks stuck in the wall or rock: 2 s, back exposed
}
// Stampede: every other boar that is free starts a charge too.
// Multiplayer: only the owner's game starts the pack's charges (it sends them to the others).
function stampede(b) { if (b.follow) return; for (const m of b.mates) if (m.state === "fight" && !m.act && !(m.stagger > 0) && m.mode !== "phase") { startAct(m, "charge"); m.act.joined = 1 } }
BEV.reaim = (b, a) => { a.n = (a.n || 0) + 1; if (a.n < nPh(b, a.def.reps)) { aimLane(b, a, 560); a.loop = 1; a.stages[a.si].to = a.runI } else jumpStage(b, a, a.stuckI + 1) };
// Face flip: a parried or charged-hit boar lands on its back, legs kicking, for 3 s (+50 % damage).
function boarFlip(b) { b.stagger = 3; b.flipped = 1; if (window.NET) NET.stg(b, 3); popText(b.x, b.y - b.h - 20, "FLIPPED!", "#ffe27a", true); shake(.5); snd("boss-slam", { rate: .9 }); burst(b.x, b.y - 30, 16, ["#ffffff", "#d8c8a0"], 240, .5, 6) }
// Piglet stampede: five lanes across the fight through the target, one gap; the piglets run 0.8 s after the lanes flash.
function pigletRun(b) {
  const g = angTo(b.x, b.y) + Math.PI / 2 + rand(-.3, .3), c = Math.cos(g), sn = Math.sin(g), px = -sn, py = c * .75, gap = Math.floor(rand(0, 5)); snd("boss-roar", { rate: 2.2, vol: .5 });
  for (let i = 0; i < 5; i++) { if (i === gap) continue; const o = (i - 2) * 86, x0 = BT.x + px * o - c * 520, y0 = BT.y + py * o - sn * 520 * .75;
    telegraph(b, { shape: "line", x: x0, y: y0, ang: Math.atan2(sn * .75, c), len: 1040, w: 46, t: .8, snd: i ? 0 : 1, glint: 0, col: "216,200,160" });
    bq(b, .8 + i * .05, () => bshot(b, "fx-piglet", x0, y0 - 20, Math.atan2(sn * .75, c), 640, { force: 1, r: 16, life: 1.8, reflect: false, ghost: 1, dmg: b.atk * .6, col: "#e8a8a0", bfx: { rot: 0 } })) }
}
function updMines(b, dt) {
  for (let i = b.mines.length - 1; i >= 0; i--) { const m = b.mines[i]; m.t += dt;
    if (m.t > 14) { b.mines.splice(i, 1); continue }
    if (m.t > .5 && P.z < 10 && !P.dead && dist(P.x, P.y, m.x, m.y) < 22) { b.mines.splice(i, 1); hurtPlayer(b.atk * .5, { x: m.x, y: m.y, noJump: 1 }, "area"); burst(m.x, m.y - 6, 8, ["#8ac86a", "#ffffff"], 160, .3, 4) } }
}
function clodHop(b, x, y, n) {
  const q = ahead(.7, rand(.5, 1), 20), d = Math.min(260, dist(x, y, q.x, q.y)), g = Math.atan2(q.y - y, q.x - x); let tx = x + Math.cos(g) * d, ty = y + 40 + Math.sin(g) * d; if (!walkable(tx, ty)) { tx = BT.x; ty = BT.y }
  lobTo(b, x, y, tx, ty, .7, 110, "fx-clod", l => { areaHit(b, l.tx, l.ty, 46, 1); bfx(b, "fx-clodhit", l.tx, l.ty, { ms: 70 }); shake(.25); snd("boss-slam", { rate: 1.5, vol: .5 }); burst(l.tx, l.ty - 8, 12, ["#7a5a3a", "#a8784a", "#b8d79a"], 200, .45, 5); if (n > 1) clodHop(b, l.tx, l.ty - 40, n - 1) }, "#7a5a3a", 46);
}

/* ---------- Mushroom King ---------- */
EDEF.shroomling = { n: "Shroomling", hp: 18, atk: 6, sp: 110, r: 11, h: 26, gold: 1, ai: "melee", col: "#d85a6a", col2: "#f2e6d0", parry: true };
function shroomStream(b, dt) {
  if (b.mode === "phase") return;
  if ((b.spawnT = (b.spawnT ?? 1.5) - dt) <= 0) { b.spawnT = nPh(b, [3, 2, 1.5]) * (myFoes(b, "powercap").length ? .5 : 1); const q = spotNear(b.x, b.y, 70, 120); if (q) { const e = bspawn(b, "shroomling", q.x, q.y, 6, "fx-sprout"); if (e) { e.cd = .8; e.onDie = x => { if (!x.quiet && b.phase > 1 && b.state === "fight") bpool(b, x.x, x.y, "fx-spore-cloud", 40, 2.5, b.atk * .25, { delay: .3, fx: { ms: 140, hold: [3, 4], end: 1, k: .9 } }) } } } }
  for (const e of myFoes(b, "shroomling")) if (e.rally) { const r = e.rally; r.t += dt; const k = Math.min(1, r.t / .7); e.x = lerp(r.sx, r.tx, k); e.y = lerp(r.sy, r.ty, k); e.z = Math.sin(Math.PI * k) * 70; e.vz = 0; if (k >= 1) { e.z = 0; e.rally = null; areaHit(b, r.tx, r.ty, 32, .5); burst(r.tx, r.ty, 6, ["#d85a6a", "#ffffff"], 120, .3, 4) } }
}
const nearShroom = (b, r) => myFoes(b, "shroomling").filter(e => dist(e.x, e.y, b.x, b.y) < r).sort((p, q) => dist(p.x, p.y, b.x, b.y) - dist(q.x, q.y, b.x, b.y))[0];
function capSpin(b, a, dt) {
  b.face = Math.floor(a.st / .06) % 2 ? 1 : -1; a.ang += clamp(angDiff(angTo(b.x, b.y), a.ang), -.7 * dt, .7 * dt);
  const sp = 330, hx = moveEnt(b, Math.cos(a.ang) * sp * dt, 0), hy = moveEnt(b, 0, Math.sin(a.ang) * sp * dt);
  if (hx) a.ang = Math.PI - a.ang; if (hy) a.ang = -a.ang; if (hx || hy) { shake(.25); burst(b.x, b.y - 40, 8, ["#ffffff", b.col2], 180, .3, 4) }
  if (a.sring) { a.sring.x = b.x; a.sring.y = b.y }
  if ((a.hitT = (a.hitT || 0) - dt) <= 0 && edist(b.x, b.y, P.x, P.y) < b.r + 14) { a.hitT = .6; hurtPlayer(b.atk, b) }
  if (Math.random() < .5) part({ x: b.x + rand(-b.r, b.r), y: b.y - rand(10, 60), vx: rand(-80, 80), vy: -rand(20, 60), life: .4, size: 5, col: pick(["#ffd0e0", "#f2e6d0"]) });
}
function rallyShrooms(b) { snd("boss-roar", { rate: 1.8, vol: .5 }); myFoes(b, "shroomling").filter(e => !e.feast).forEach((e, i) => { const go = () => { if (e.dead) return; const q = ahead(.6, rand(.5, 1), 40); bmark(b, q.x, q.y, 32, .7, null, "rgba(255,120,150,.45)"); e.rally = { sx: e.x, sy: e.y, tx: q.x, ty: q.y, t: 0 }; e.stagger = .9 }; if (i % 2) bq(b, .4, go); else go() }) } // two waves
// Feast race: three Shroomlings walk to the king along marked paths; any that arrives is eaten (+5 % HP).
function feastRace(b) { snd("boss-roar", { rate: 1.6, vol: .5 }); popText(b.x, b.y - b.h - 20, "FEAST!", "#7dffb0", true);
  for (let i = 0; i < 3; i++) { const q = spotNear(b.x, b.y, 300, 400), e = q && bspawn(b, "shroomling", q.x, q.y, 99, "fx-sprout"); if (!e) continue; e.feast = 1;
    telegraph(b, { shape: "line", x: e.x, y: e.y, ang: Math.atan2(b.y - e.y, b.x - e.x), len: dist(e.x, e.y, b.x, b.y), w: 22, t: 4, snd: 0, glint: 0, col: "125,255,176" }) } }
function feastTick(b, dt) {
  for (const e of myFoes(b, "shroomling")) { if (!e.feast) continue; e.stagger = .2; const g = dist(e.x, e.y, b.x, b.y);
    if ((e.feastT = (e.feastT || 0) + dt) > 7) { e.feast = 0; e.stagger = 0; continue } // stuck on the way: a plain Shroomling again
    if (g > b.r + 12) { moveEnt(e, (b.x - e.x) / g * 75 * dt, (b.y - e.y) / g * 75 * dt); e.face = b.x < e.x ? -1 : 1; continue }
    e.dead = true; e.deadT = 0; e.quiet = 1; if (b.state !== "fight") continue; const h = Math.round(b.mhp * .05); b.hp = Math.min(b.mhp, b.hp + h); b.lastHp = b.hp; if (window.NET) NET.heal(b, h);
    popText(b.x, b.y - b.h - 20, "+" + h, "#7dffb0", true); snd("spore-burst", { rate: .7 }); burst(b.x + b.face * 30, b.y - 60, 14, ["#ffd0e0", "#d85a6a", "#ffffff"], 200, .5, 5) } }
// Variable hop: the landing ring follows you until 0.2 s before he lands; far away, the first hop is a high leap onto you.
const hopSt = (b, a, n, k) => { a.far = dist(b.x, b.y, BT.x, BT.y) > 520; const s = [{ f: 0, d: .3, tell: 1, face: 1 }, { f: 1, d: .3, tell: 1, face: 1 }];
  for (let i = 0; i < n; i++) s.push({ f: 2, d: (i || !a.far ? .55 : 1) * k, ev: "shHop", tick: hopTrack }, { f: 3, d: .14 }); s.push({ f: [4, 5], d: .9, rec: 1 }); return s };
BEV.shHop = (b, a) => { const far = a.far && !a.hops, dur = (far ? 1 : .5) * (a.hopK || 1) / a.spd, q = far ? { x: BT.x, y: BT.y } : ahead(.4, rand(0, 1), 25); a.hops = (a.hops || 0) + 1;
  if (!walkable(q.x, q.y)) { q.x = BT.x; q.y = BT.y } snd("jump", { rate: far ? .5 : .7 }); if (far) popText(b.x, b.y - b.h - 20, "HERE I COME!", "#ffd0e0", true);
  a.hm = telegraph(b, { x: q.x, y: q.y, r: b.r * 1.4, t: dur }); bjump(b, q.x, q.y, dur, far ? 260 : 110, () => { shake(.45); snd("boss-slam", { rate: 1.3 }); bfx(b, "fx-stars", b.x, b.y - 20, { ms: 45 }); areaHit(b, b.x, b.y, b.r * 1.4 - 8, 1); bwave(b, b.x, b.y, "fx-shockwave", { sp: 260, low: 1 }) }, true) };
function hopTrack(b, a, dt) { const j = b.jump; if (!j || j.dur - j.t <= lockT(b)) return; const g = dist(j.tx, j.ty, BT.x, BT.y), m = 260 * dt; if (g < 1) return;
  const k = Math.min(1, m / g), x = j.tx + (BT.x - j.tx) * k, y = j.ty + (BT.y - j.ty) * k; if (!walkable(x, y)) return; j.tx = x; j.ty = y; if (a.hm) { a.hm.x = x; a.hm.y = y } }
// SPORE BOMB: lands on you = sticks 3 s (dashing does not remove it), then an 8 s cloud where you stand.
function sporeLand(b, x, y) { if (!P.dead && !P.pin && P.z < 10 && dist(P.x, P.y, x, y) < 50) { b.sporeT = 3; popText(P.x, P.y - 90, "SPORE BOMB! CARRY IT AWAY", "#ff9ab0", true); snd("spore-burst", { rate: 1.3 }) }
  else bpool(b, x, y, "fx-spore-cloud", 40, 2.5, b.atk * .25, { delay: .2, fx: { ms: 140, hold: [3, 4], end: 1, k: .9 } }) }
function sporeTick(b, dt) { feastTick(b, dt); if (!(b.sporeT > 0)) return; if (b.state !== "fight" || P.dead) { b.sporeT = 0; return }
  b.sporeT -= dt; if (Math.random() < .4) part({ x: P.x + rand(-10, 10), y: P.y - rand(30, 60), vy: -rand(10, 40), life: .4, size: 4, col: pick(["#ff9ab0", "#d85a6a"]) });
  if (b.sporeT <= 0) { snd("spore-burst", { rate: .6 }); burst(P.x, P.y - 30, 16, ["#ff9ab0", "#d85a6a", "#ffffff"], 220, .5, 5); bpool(b, P.x, P.y, "fx-spore-cloud", 80, 8, b.atk * .3, { delay: .15, fx: { ms: 140, hold: [3, 4], end: 1, k: 1.4 } }) } }
// Spore lanes: four lines of spores from the king that stay 5 s.
function sporeLanes(b) { const q0 = rand(0, 1.57); for (let i = 0; i < 4; i++) { const q = q0 + i * 1.571; telegraph(b, { shape: "line", x: b.x, y: b.y, ang: q, len: 420, w: 50, t: .6, snd: 0 });
  for (let d = 70; d <= 420; d += 60) { const x = b.x + Math.cos(q) * d, y = b.y + Math.sin(q) * d * .75; if (walkable(x, y)) bpool(b, x, y, "fx-spore-cloud", 30, 5.6, b.atk * .25, { delay: .6, fx: { ms: 140, hold: [3, 4], end: 1, k: .7 } }) } } }
// Power caps (phase 2): while one stands Shroomlings come twice as fast; a chopped cap puffs spores.
EDEF.powercap = { n: "Power Cap", hp: 40, atk: 0, sp: 0, r: 18, h: 44, gold: 0, ai: "egg", col: "#d85a6a", col2: "#f2e6d0", parry: false, think: () => { }, draw: drawCap };
function plantCaps(b) { snd("spore-burst", { rate: .5 }); for (let i = 0; i < 3; i++) { const q = spotNear(b.x, b.y, 140, 280), e = q && bspawn(b, "powercap", q.x, q.y, 3, "fx-sprout"); if (e) e.onDie = x => { if (!x.quiet) bpool(b, x.x, x.y, "fx-spore-cloud", 50, 1.5, b.atk * .25, { delay: .25, fx: { ms: 120, hold: [3, 4], end: 1, k: 1 } }) } } }
function drawCap(e) { const k = e.dead ? Math.max(0, 1 - e.deadT / .45) : 1; if (k <= 0) return; shadow(e.x, e.y, 18, .3 * k); const q = e.minion;
  cx.save(); cx.globalAlpha = k; cx.translate(Math.round(e.x), Math.round(e.y - e.z)); const f = e.flash > 0 ? { tint: "#ffffff", tintA: .6 } : {};
  if (!(q && drawBFrame(q.id, "fx-cap", bCount(q.id, "fx-cap") - 1, 0, 0, bScale(q, "fx-cap") * 1.4, 1, f))) { cx.fillStyle = "#f2e6d0"; cx.fillRect(-5, -24, 10, 24); cx.fillStyle = e.flash > 0 ? "#ffffff" : "#d85a6a"; cx.beginPath(); cx.ellipse(0, -28, 20, 13, 0, 0, 6.283); cx.fill() }
  cx.restore() }
// Hide in the court (phase 3): he shrinks among six fake kings; the real one glints every 2 s. A hit on him ends it (dmgMul).
EDEF.fakeking = { n: "Fake King", hp: 1, atk: 0, sp: 0, r: 24, h: 70, gold: 0, ai: "egg", col: "#d85a6a", col2: "#f2e6d0", parry: false, think: () => { }, draw: drawFakeKing };
function drawFakeKing(e) { const k = e.dead ? Math.max(0, 1 - e.deadT / .3) : 1, q = e.minion; if (k <= 0 || !q) return; shadow(e.x, e.y, 26, .3 * k);
  cx.save(); cx.globalAlpha = k; drawBFrame(q.id, "move", Math.floor(T * 1000 / 160) % bCount(q.id, "move"), e.x, e.y - e.z, 1.1 * seqK(q.id, "move"), e.face || 1, e.flash > 0 ? { tint: "#ffffff", tintA: .6 } : {}); cx.restore() }
BEV.courtGo = b => { snd("spore-burst", { rate: .4, vol: 1 }); burst(b.x, b.y - 40, 30, ["#ffd0e0", "#f2e6d0", "#ffffff"], 260, .7, 8); b.cfg.scale0 ??= b.cfg.scale; b.cfg.scale = 1.1; b.glintT = 2;
  for (let i = 0; i < 6; i++) { const q = spotNear(b.x, b.y, 60, 220), e = q && bspawn(b, "fakeking", q.x, q.y, 6); if (!e) continue; e.goal = q;
    e.onDie = x => { if (x.quiet) return; popText(x.x, x.y - 70, "FAKE!", "#ff9ab0", true); bpool(b, x.x, x.y, "fx-spore-cloud", 55, 2.5, b.atk * .3, { delay: .15, fx: { ms: 140, hold: [3, 4], end: 1, k: 1 } }) } } };
function courtTick(b, a, dt) { // everyone walks to new spots near you; the real king glints every 2 s
  for (const e of [b, ...myFoes(b, "fakeking")]) { if (!e.goal || dist(e.x, e.y, e.goal.x, e.goal.y) < 20) e.goal = spotNear(BT.x, BT.y, 90, 260) || { x: e.x, y: e.y }; const g = dist(e.x, e.y, e.goal.x, e.goal.y);
    if (g > 1) { moveEnt(e, (e.goal.x - e.x) / g * 95 * dt, (e.goal.y - e.y) / g * 95 * dt); e.face = e.goal.x < e.x ? -1 : 1 } }
  if ((b.glintT -= dt) <= 0) { b.glintT = 2; b.glint = .15; snd("telegraph", { rate: 1.6, vol: .3 }) } }
BEV.courtOut = b => courtEnd(b);
function courtEnd(b) { if (b.cfg.scale0) { b.cfg.scale = b.cfg.scale0; b.cfg.scale0 = null } b.goal = null; for (const e of myFoes(b, "fakeking")) { e.dead = true; e.deadT = 0; e.quiet = 1; burst(e.x, e.y - 30, 8, ["#ffd0e0", "#ffffff"], 150, .4, 4) } }
const courtCheck = b => { if (b.cfg.scale0 && !(b.act && b.act.k === "court")) courtEnd(b) }; // cancelled or died mid-hide

/* ---------- Scarab Queen and King ---------- */
EDEF.egg = { n: "Egg", hp: 1, atk: 0, sp: 0, r: 13, h: 24, gold: 0, ai: "egg", col: "#f2e6c8", col2: "#d8b878", parry: false, think: () => { }, draw: drawEgg };
function layEgg(b, x, y, fuse) {
  const e = bspawn(b, "egg", x, y, 1); if (!e) return; e.fuse = fuse;
  e.onDie = x => { if (x.quiet) return; const q = [b, b.partner].find(t => t && t.state === "fight" && !t.dead) || b; const g = Math.atan2(q.y - q.h / 2 - x.y, q.x - x.x); // hit back: it flies at the Queen (or the King)
    shoot({ x: x.x, y: x.y - 14, vx: Math.cos(g) * 460, vy: Math.sin(g) * 460, kind: "bfx", bfx: { id: b.id, seq: "fx-egg", ms: 80, s: bScale(b, "fx-egg") }, mine: true, refl: 1, mult: 2.5, r: 12, life: 2, col: "#f2e6c8" }); snd("swing", { rate: 1.4 }) };
}
function updEggs(b, dt) {
  for (const e of FOES) { if (e.type !== "egg" || e.dead || e.minion !== b) continue;
    if ((e.fuse -= dt) > 0) continue; e.dead = true; e.deadT = 0; e.quiet = 1;
    if (e.hatch || Math.random() < .5) { const s = bspawn(b, "scorpion", e.x, e.y, 4); burst(e.x, e.y - 12, 14, ["#f2e6c8", "#d8b878", "#ffffff"], 200, .4, 5); if (s) s.cd = .6 }
    else { areaHit(b, e.x, e.y, 60, 1); bfx(b, "fx-eggboom", e.x, e.y, { ms: 80 }); explode(e.x, e.y, 60, 0, ["#ffd27a", "#f2e6c8", "#ffffff"], false); snd("fireball-explode", { rate: 1.3, vol: .6 }) } }
}
function drawEgg(e) {
  const k = e.dead ? Math.max(0, e.deadT / .45) : 1; if (k <= 0) return; shadow(e.x, e.y, 13, .25 * k);
  const w = e.flash > 0 || (e.fuse < .5 && Math.floor(T * 14) % 2);
  cx.save(); cx.globalAlpha = k; cx.translate(Math.round(e.x), Math.round(e.y - e.z)); cx.rotate(Math.sin(T * (e.fuse < .7 ? 30 : 8)) * .08);
  const q = e.minion, sq = e.fuse < .5 ? "egg-tell" : "fx-egg"; // art: still egg, wobble in its last second, glowing tell
  if (!(q && drawBFrame(q.id, sq, sq === "fx-egg" && e.fuse < 1 ? 1 : 0, 0, 0, bScale(q, sq), 1, { tint: w ? "#ffffff" : null, tintA: .6 }))) {
    cx.fillStyle = w ? "#ffffff" : "#f2e6c8"; cx.beginPath(); cx.ellipse(0, -14, 11, 14, 0, 0, 6.283); cx.fill(); cx.strokeStyle = "#5a4a2a"; cx.lineWidth = 2; cx.stroke();
    cx.fillStyle = w ? "#ffffff" : "#d8b878"; cx.fillRect(-6, -19, 4, 4); cx.fillRect(3, -11, 3, 3) }
  cx.restore();
}
function royalMark(b) {
  const k = b.partner; snd("boss-tell", { rate: .8, vol: .6 }); popText(BT.x, BT.y - 90, "MARKED!", "#ffd27a", true);
  k.royal = { x: BT.x, y: BT.y, t: 0, lock: 1.2, h: { kind: "sigil", x: BT.x, y: BT.y, life: 9, t: 0, from: k, bfx: { draw: drawSigil } } }; HAZ.push(k.royal.h);
}
// Boomerang apex: stops 0.3 s with a glint, re-aims at you, comes back fast.
function boomApex(b, g) { if (!g) return; bq(b, .55, () => { if (g.mine) return; g.sp = 0; g.curve = 0; ring(g.x, g.y, 4, 26, "#ffffff", .3, 3); snd("telegraph", { rate: 1.8, vol: .3 }) });
  bq(b, .85, () => { if (g.mine) return; g.ang = Math.atan2(BT.y - 24 - g.y, BT.x - g.x); g.sp = 560 }) }
// MARK AND CHARGE: the King's marked charge runs into the Queen: both crash, she is stunned 2.5 s.
function royalCrash(k, q) { shake(.7); snd("boss-slam", { rate: .9 }); popText(q.x, q.y - q.h - 20, "ROYAL CRASH!", "#ffe27a", true); burst(q.x, q.y - 40, 20, ["#ffd27a", "#ffffff"], 260, .5, 6);
  if (q.act) endAct(q, true); q.stagger = 2.5; if (window.NET) NET.stg(q, 2.5) }
BEV.flitAim = (b, a) => { a.n = (a.n || 0) + 1; a.dh = telegraph(b, { x: BT.x, y: BT.y, r: 58, t: a.stages[a.si].d / a.spd * a.tellK + .3 / a.spd }); snd("boss-tell", { rate: 1.6, vol: .4 }) };
function diveTrack(b, a) { if (a.dh && a.stages[a.si].d / a.spd * a.tellK - a.st > lockT(b)) { a.dh.x = BT.x; a.dh.y = BT.y } }
BEV.flitGo = (b, a) => { const h = a.dh, k = a.n === 3 ? .6 : 1, tx = b.x + (h.x - b.x) * k, ty = b.y + (h.y - b.y) * k; if (k < 1) h.t = h.life; snd("jump", { rate: 1.2 });
  bjump(b, walkable(tx, ty) ? tx : b.x, walkable(tx, ty) ? ty : b.y, .28 / a.spd, 45, () => { bImpact(b, b.x, b.y, .6); areaHit(b, b.x, b.y, 56, .9) }, true) };
BEV.scWhipTell = (b, a) => { b.face = BT.x < b.x ? -1 : 1; telegraph(b, { shape: "cone", x: b.x, y: b.y, ang: b.face > 0 ? 0 : Math.PI, half: 1.1, r: 130, t: a.stages[a.si].d / a.spd }) };
BEV.scWhip = b => { snd("swing-heavy", { rate: 1.3 }); arcHit(b, 130, 1.1, 1) };
// Swarm carpet: lanes of scarabs cross the floor side by side; one lane pair is a gap.
function swarmCarpet(b) { const g = pick([0, 1.571, 3.142, 4.712]), c = Math.cos(g), s = Math.sin(g), gap = Math.floor(rand(2, 6)), n = 9 + 2 * coop(b), x0 = BT.x - c * 430, y0 = BT.y - s * 430; snd("sand-rumble", { rate: 1.5 });
  for (let i = 0; i < n; i++) { if (i === gap || i === gap + 1) continue; const o = (i - (n - 1) / 2) * 56, x = x0 - s * o, y = y0 + c * o;
    telegraph(b, { shape: "line", x, y, ang: g, len: 860, w: 40, t: .7, snd: 0, glint: 0 }); bq(b, .7, () => bline(b, x, y, g, "fx-swarm", { sp: 230, len: 70, life: 3.8, dmg: b.atk * .45 })) } }
// Horn plough run: a wall sticks his horn (1.8 s open).
function ploughRun(b, a, dt) { const r = runStep(b, a, dt, 560, 1.1, ["#f1d3a0", "#d9b07a"]); if (r === "parry") return endAct(b, true);
  if (r === "wall") { const x = b.x, y = b.y; jumpStage(b, a, a.si + 1); b.x = x; b.y = y; bq(b, 0, () => { if (b.act) endAct(b, true); b.stagger = 1.8; if (window.NET) NET.stg(b, 1.8); popText(b.x, b.y - b.h - 20, "HORN STUCK!", "#ffe27a", true); shake(.5) }) } }
function drawSigil(h) { const r = 38 + Math.sin(T * 8) * 3, lock = h.from.royal && h.from.royal.t >= h.from.royal.lock; cx.save(); cx.translate(h.x, h.y); cx.strokeStyle = lock ? "rgba(255,90,60,.9)" : "rgba(255,215,120,.85)"; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(0, 0, r, r * .6, 0, 0, 6.283); cx.stroke(); cx.rotate(T * 2); cx.beginPath(); for (let i = 0; i < 5; i++) { const q = i * 2.513; cx.lineTo(Math.cos(q) * r * .7, Math.sin(q) * r * .42) } cx.closePath(); cx.stroke(); cx.restore() }

/* ---------- Sandworm ---------- */
BEV.dive = b => { snd("sand-rumble"); bfx(b, "fx-erupt", b.x, b.y - 10, { ms: 80, ground: true }) };
BEV.under = b => { b.mound = bfx(b, "fx-mound", b.x, b.y - 6, { loop: 1, ms: 90, life: 99, ground: true, follow: e => { e.x = b.x; e.y = b.y - 6 } }) };
// TREMOR SENSE: how loud this game's hero is (dash 1, swing .6, walk .25, still 0) and where the worm last heard it.
// Other players' heroes (BT is not P) are always heard (each game only knows its own hero's noise); above the sand it sees you.
function wormSense(b, dt) {
  const n = P.dead ? 0 : P.dash > 0 ? 1 : P.atkT > 0 ? .6 : P.mv ? .25 : 0; b.noise = Math.max(n, (b.noise || 0) - dt * 1.5);
  if (BT !== P || n > 0 || !b.hide || !b.hear) b.hear = { x: BT.x, y: BT.y };
  const t = b.thump; if (t && (t.t -= dt) <= 0) b.thump = null; else if (t && (t.k = (t.k || 0) - dt) <= 0) { t.k = .5; ring(t.x, t.y, 10, 70, "rgba(240,210,150,.8)", .5, 3); snd("boss-slam", { rate: 2.2, vol: .25 }) } // the post pounds
  if (b.state === "fight" && b.mode !== "phase" && !b.enraged && b.postsPh !== b.phase) { b.postsPh = b.phase; // three thumper posts per phase
    for (const e of myFoes(b, "thumper")) { e.dead = true; e.deadT = 0; e.quiet = 1 }
    for (let i = 0; i < 3; i++) { const q = spotNear(b.hx ?? b.x, b.hy ?? b.y, 180, 330), e = q && bspawn(b, "thumper", q.x, q.y, 3, "fx-erupt"); if (e) e.onDie = x => { if (x.quiet) return; b.thump = { x: x.x, y: x.y, t: 4 }; popText(x.x, x.y - 60, "THUMP THUMP", "#ffe27a", true) } } }
}
// Where the hunt goes: a pounding post (not enraged), else where it last heard you.
const wormGoal = b => b.thump && !b.enraged ? b.thump : BT === P ? b.hear || BT : BT;
function huntTick(b, a, dt) { // under the sand: heads for the sound and leaves a ripple trail (louder hero: faster)
  const q = wormGoal(b), g = Math.atan2(q.y - b.y, q.x - b.x), sp = q === b.thump || BT !== P ? 170 : 110 + 130 * (b.noise || 0); if (dist(b.x, b.y, q.x, q.y) > 30) moveEnt(b, Math.cos(g) * sp * dt, Math.sin(g) * sp * dt);
  if ((a.rip = (a.rip || 0) - dt) <= 0) { a.rip = .12; ring(b.x, b.y, 8, 46, "rgba(240,210,150,.7)", .6, 3); part({ x: b.x + rand(-20, 20), y: b.y, vy: -rand(30, 70), life: .4, size: 5, col: pick(["#f1d3a0", "#d9b07a"]), g: 200 }) }
  const d = a.decoy; if (d) { const o = { x: BT.x + Math.cos(d.q) * 190, y: BT.y + Math.sin(d.q) * 140 }, h = Math.atan2(o.y - d.y, o.x - d.x); if (dist(d.x, d.y, o.x, o.y) > 30) { d.x += Math.cos(h) * 230 * dt; d.y += Math.sin(h) * 230 * dt }
    if ((d.rip = (d.rip || 0) - dt) <= 0) { d.rip = .12; ring(d.x, d.y, 8, 46, "rgba(240,210,150,.7)", .6, 3) } } // the decoy: same ripples, no sand spray
}
BEV.rise = (b, a) => { if (b.mound) { b.mound.life = 0; b.mound = null } if (a.dm) { a.dm.life = 0; a.dm = null } const q = wormGoal(b); a.thumped = q === b.thump; a.tx = q.x; a.ty = q.y; a.hitW = 0;
  a.riseH = telegraph(b, { x: a.tx, y: a.ty, r: 84, t: a.stages[a.si].d / a.spd }); if (a.decoy) a.decoy.h = telegraph(b, { x: a.decoy.x, y: a.decoy.y, r: 84, t: a.stages[a.si].d / a.spd, snd: 0 }); snd("sand-rumble", { rate: 1.4 }); shake(.3) };
function riseTick(b, a, dt) { // the burst ring follows the sound until 0.25 s before it erupts
  if (a.stages[a.si].d / a.spd - a.st <= lockT(b) + .05 || a.thumped) return; const q = wormGoal(b), g = dist(a.tx, a.ty, q.x, q.y), m = (BT === P ? 110 + 200 * (b.noise || 0) : 280) * dt;
  if (g > 1) { const k = Math.min(1, m / g); a.tx += (q.x - a.tx) * k; a.ty += (q.y - a.ty) * k } if (a.riseH) { a.riseH.x = a.tx; a.riseH.y = a.ty } }
BEV.erupt = (b, a) => { if (!walkable(a.tx, a.ty)) { a.tx = b.x; a.ty = b.y } b.x = a.tx; b.y = a.ty; shake(.6); snd("boss-slam"); bfx(b, "fx-erupt", b.x, b.y - 20, { ms: 70 }); const x = b.x, y = b.y; linger(b, .3, () => wormHit(b, x, y, 84) && (a.hitW = 1));
  const d = a.decoy; if (d) { a.decoy = null; snd("boss-tell", { rate: .45, vol: .5 }); burst(d.x, d.y - 10, 10, ["#d9b07a", "#c8945a"], 120, .4, 4) } // the decoy: a hollow puff
  if (a.thumped && b.thump) { b.thump = null; a.stunned = 1; bq(b, .3, () => { if (b.act) endAct(b, true); b.stagger = 2; if (window.NET) NET.stg(b, 2); popText(b.x, b.y - b.h - 20, "STUNNED!", "#ffe27a", true) }) } };
BEV.under0 = BEV.under; BEV.under = (b, a) => { BEV.under0(b, a); if (a && a.k === "ambush" && b.phase > 2) { const d = a.decoy = { x: b.x, y: b.y, q: rand(0, 6.283) }; a.dm = bfx(b, "fx-mound", d.x, d.y - 6, { loop: 1, ms: 90, life: 99, ground: true, follow: e => { if (b.act !== a) e.life = 0; e.x = d.x; e.y = d.y - 6 } }) } }; // twin ripples
// MAW WINDOW (phase 2): a missed ambush leaves the head up 2 s; the tongue takes double damage, the front of the mouth gulps you after 1 s.
BEV.mawChk = (b, a) => { if (b.phase < 2 || a.hitW || a.stunned || a.k !== "ambush") return; a.maw = 1; a.stages[a.si].d = 2 * a.spd; popText(b.x, b.y - b.h - 20, "MAW OPEN", "#ffe27a", true); snd("boss-roar", { rate: 1.3, vol: .5 }) };
function mawTick(b, a, dt) { if (!a.maw || P.dead || P.pin) return; const dx = (P.x - b.x) * b.face; if (dx > 10 && dx < 170 && Math.abs(P.y - b.y) < 70) { if ((a.mawT = (a.mawT || 0) + dt) > 1) { a.mawT = 0; stuckHero(b) } } else a.mawT = Math.max(0, (a.mawT || 0) - dt) }
// Breach aim: the landing ring and its line follow you until 0.25 s before the worm leaves the sand.
function breachAim(b, a, dt) { if (a.stages[a.si].d / a.spd - a.st <= lockT(b) + .05) return; const q = wormGoal(b), g = dist(a.tx, a.ty, q.x, q.y), m = 420 * dt; if (g > 1) { const k = Math.min(1, m / g); a.tx += (q.x - a.tx) * k; a.ty += (q.y - a.ty) * k }
  if (!walkable(a.tx, a.ty)) { a.tx = q.x; a.ty = q.y } if (a.hB) { a.hB.x = a.tx; a.hB.y = a.ty } if (a.hL) { a.hL.ang = Math.atan2(a.ty - a.by, a.tx - a.bx); a.hL.len = dist(a.bx, a.by, a.tx, a.ty) } }
function sandRocks(b, x, y, o) { snd("sand-rumble", { rate: 1.6, vol: .5 }); for (let i = 0; i < 4; i++) bshot(b, "fx-sand", x, y - 20, o + .785 + i * 1.571, 300, { r: 12, life: 1.4, dmgMult: .55, bfx: { rot: "spin", s: 1 } }) } // diagonal rocks
// Sliding pit rock: a lane shows 0.5 s, then a rock rolls from the rim through the middle.
function pitRock(b, p) { const q = rand(0, 6.283), sx = p.x + Math.cos(q) * (p.r + 60), sy = p.y + Math.sin(q) * (p.r + 60), g = Math.atan2(p.y - sy, p.x - sx);
  telegraph(b, { shape: "line", x: sx, y: sy, ang: g, len: (p.r + 60) * 2, w: 34, t: .5 }); bq(b, .5, () => bshot(b, "fx-sand", sx, sy - 14, g, 360, { r: 15, life: 1.1, dmgMult: .7, bfx: { rot: "spin", s: 1.3 } })) }
EDEF.thumper = { n: "Thumper", hp: 1, atk: 0, sp: 0, r: 14, h: 50, gold: 0, ai: "egg", col: "#c8945a", col2: "#6a4a2a", parry: false, think: () => { }, draw: drawThumper };
function drawThumper(e) { const k = e.dead ? Math.max(0, 1 - e.deadT / .45) : 1; if (k <= 0) return; shadow(e.x, e.y, 14, .3 * k);
  const q = e.minion; cx.save(); cx.globalAlpha = k; cx.translate(Math.round(e.x), Math.round(e.y - e.z));
  if (!(q && BATL[q.id] && BATL[q.id].j.seq["fx-thumper"] && drawBFrame(q.id, "fx-thumper", 0, 0, 0, bScale(q, "fx-thumper"), 1))) { // placeholder post until ART-BOSSES draws fx-thumper
    cx.fillStyle = e.flash > 0 ? "#ffffff" : "#6a4a2a"; cx.fillRect(-7, -50, 14, 50); cx.fillStyle = "#c8945a"; cx.fillRect(-11, -56, 22, 10); cx.fillRect(-9, -22, 18, 5) }
  cx.restore() }
// Every Sandworm hit takes half the hero's max HP after armour (raw is scaled back up by the armour formula in hurtPlayer).
const halfHp = () => { const st = stats(); return Math.ceil(st.mhp / 2) * (50 + st.def) / 50 };
function wormHit(b, x, y, r) { if (!P.dead && edist(x, y, P.x, P.y) < r + 8) { const h = hurtPlayer(halfHp(), { x, y, noJump: 1 }, "unparryable"); if (h) b.hitAt = b.clock; return h } }
// Quicksand pit: warn s of sand swirl (harmless), then 5 s of quicksand.
function sandPit(b, x, y, warn, r = 58) { if (!walkable(x, y)) return null; const p = { x, y, r, warn, life: 5, t: 0 }; b.pits.push(p); telegraph(b, { x, y, r, t: warn, snd: 0, glint: 0, col: "255,200,120" }); return p } // sand-coloured shape: quicksand opens here
function sandSnare(b) {
  snd("sand-rumble", { rate: .8, vol: 1 }); const n = 8, gap = Math.floor(rand(0, n)), q0 = rand(0, 6.283);
  for (let i = 0; i < n; i++) if (i !== gap && (i + 1) % n !== gap) { const q = q0 + i / n * 6.283; sandPit(b, BT.x + Math.cos(q) * 125, BT.y + Math.sin(q) * 90, 1.1, 50) }
  sandPit(b, BT.x, BT.y, 1.1, 50);
}
function updSand(b, dt) {
  const storm = b.enraged && b.state === "fight";
  if (storm) { P.mud = Math.min(P.mud, .7); const [vx, vy, vw, vh] = camView(); for (let i = 0; i < 3; i++) part({ x: vx + rand(-100, vw), y: vy + rand(0, vh), vx: rand(500, 700), vy: rand(40, 90), life: .5, size: pick([2, 3]), col: pick(["#f1d3a0", "#d9b07a", "#c8945a"]), a: .7 }) }
  if (b.mode !== "phase" && (b.sandT -= dt) <= 0) { b.sandT = nPh(b, [3.6, 2.9, 2.3]) * (storm ? .35 : 1) * rand(.8, 1.2); const f = anyFighter(b), q = spotNear(f.x, f.y, 40, 240); if (q && b.pits.length < (storm ? 10 : 5)) sandPit(b, q.x, q.y, 1) }
  let inPit = false;
  for (let i = b.pits.length - 1; i >= 0; i--) { const p = b.pits[i]; p.t += dt;
    if (p.t > p.warn + p.life) { b.pits.splice(i, 1); continue }
    if (p.t < p.warn || P.dead || P.pin || P.z > 10 || dist(P.x, P.y, p.x, p.y) > p.r) continue;
    inPit = true; P.mud = Math.min(P.mud, .45); const c = p.slide ? p : b, g = dist(c.x, c.y, P.x, P.y), v = p.slide ? 80 : 54; if (g > (p.slide ? 8 : 30)) moveEnt(P, (c.x - P.x) / g * v * dt, (c.y - P.y) / g * v * dt); // dragged toward the worm (a sliding pit: to its middle)
  }
  b.sinkT = inPit ? b.sinkT + dt : 0;
  if (b.sinkT > .6 && b.mode !== "phase" && !(b.stagger > 0) && !(b.act && b.act.k === "gulp")) { b.sinkT = 0; stuckHero(b) }
}
// Stuck: the hero cannot move; the worm comes up under it 1.2 s later. A dash in the last 0.3 s before that frees it; an early dash wastes the one try.
function stuckHero(b) {
  if (b.act) endAct(b, true); startAct(b, "gulp"); const x = P.x, y = P.y, D = 1.2, W = .35;
  popText(P.x, P.y - 90, "STUCK!", "#ffb070", true); snd("sand-rumble", { rate: .7, vol: 1.1 }); shake(.3);
  pinHero(b, { dur: D + .3, sand: 1, D, W, hold: s => { P.x = x; P.y = y; if (s.tried || !actTap("dash")) return; s.tried = 1;
    if (s.t > D - W) { freeHero(); P.iframes = .6; tossHero(P.aim, 110, 220); popText(P.x, P.y - 90, "ESCAPED!", "#ffe27a", true); snd("jump", { rate: 1.3 }) }
    else { popText(P.x, P.y - 90, "TOO EARLY!", "#ff7a5a", true); snd("boss-tell", { rate: .6, vol: .5 }) } } });
  b.gulpX = x; b.gulpY = y; telegraph(b, { x, y, r: 60, t: D, snd: 0 }); /* where the worm comes up */
}
BEV.gulpBite = b => {
  b.x = b.gulpX ?? BT.x; b.y = b.gulpY ?? BT.y; /* gulpX: where this game's own hero got stuck; otherwise the owner's target (multiplayer) */ b.gulpX = b.gulpY = undefined; shake(.7); snd("boss-slam"); bfx(b, "fx-erupt", b.x, b.y - 20, { ms: 70 });
  if (P.pinS && P.pinS.b === b) { freeHero(); P.iframes = 0; hurtPlayer(halfHp(), { x: b.x, y: b.y, noJump: 1 }, "unparryable"); popText(P.x, P.y - 110, "GULP!", "#ff7a5a", true); if (!P.dead) tossHero(rand(0, 6.283), 120, 280) }
};

/* ---------- Frost Wraith ---------- */
// Ice reaper teleport-slash: fade out in frost, reappear behind or beside the hero, flash for 0.5-0.6 s (0.45-0.5 s in phase 3;
// real time, whatever the pace) so there is time to dodge, slash; 1-2 in a row in phase 1, 2-3 in phase 2, 3-4 in phase 3, then a 1.2 s slump to punish.
const rendSt = (b, a) => {
  const claw = b.enraged && bCount(b.id, "atk-eclaw") > 1 ? "atk-eclaw" : "atk-claw"; // enraged: the double rend art
  const [lo, hi] = nPh(b, [[1, 2], [2, 3], [3, 4]]), tell = (b.phase > 2 ? rand(.45, .5) : rand(.5, .6)) * a.spd; a.reps = Math.round(rand(lo - .49, hi + .49));
  return [{ seq: "atk-blink", f: 0, d: .1, face: 1, ev: "tpOut" }, { seq: "atk-blink", f: [1, 2], d: .14, inv: 1 }, { hide: 1, d: .22, ev: "tpMark" }, { seq: "atk-blink", f: 3, d: .06, ev: "tpIn" },
    { seq: claw, f: [0, 1], d: tell, tell: 1, face: 1, ev: "rendTell" }, { seq: claw, f: 2, d: .07, live: 1, ev: "rendCut" }, { seq: claw, f: 3, d: .1, live: 1 },
    { seq: claw, f: 3, d: .14, ev: "rendNext" }, { seq: claw, f: 0, d: .3 * a.spd, ev: "upPause" }, /* the off beat */ { seq: "atk-upper", f: [0, 1], d: .42 * a.spd, ev: "upTell" }, { seq: "atk-upper", f: 2, d: .08, live: 1, ev: "upCut" }, { seq: "atk-upper", f: 3, d: .12, live: 1 },
    { seq: "stagger", f: [0, 1], cyc: .3, d: 1.2 * a.rspd, rec: 1 }];
};
BEV.tpOut = b => { snd("boss-teleport"); bfx(b, "fx-blink", b.x, b.y - bLift(b) - 100, { ms: 45 }); burst(b.x, b.y - 60, 14, ["#ffffff", "#bfe6ff", "#8fd0ff"], 200, .4, 4) };
BEV.tpMark = (b, a) => { // the spot: mostly behind the hero (or at its front side), level with where it is heading; a frost mark shows it while the boss is gone
  const q = ahead(.25, .8), c = Math.cos(BT.aim), back = Math.abs(c) > .3 ? -Math.sign(c) : pick([-1, 1]), side = Math.random() < .65 ? back : -back; let x = b.x, y = b.y;
  for (const sx of [side, -side]) { const tx = q.x + sx * rand(62, 80), ty = q.y + rand(-18, 18); if (walkable(tx, ty)) { x = tx; y = ty; break } } // the claw sweeps sideways, so stay level
  a.tx = x; a.ty = y; bmark(b, x, y, 40, .22 / a.spd, null, "rgba(170,220,255,.6)"); for (let i = 0; i < 6; i++) part({ x: x + rand(-30, 30), y: y - rand(0, 80), vy: -rand(20, 60), life: .3, size: 4, col: pick(["#ffffff", "#bfe6ff"]), add: 1 });
};
BEV.tpIn = (b, a) => { b.x = a.tx; b.y = a.ty; b.face = BT.x < b.x ? -1 : 1; snd("boss-teleport"); bfx(b, "fx-blink", b.x, b.y - bLift(b) - 100, { ms: 40 }) };
BEV.rendTell = b => { b.tellFlash = .12; snd("boss-tell"); glow(b.x, b.y - 70, 70, "rgba(190,230,255,.9)", .2) };
BEV.upPause = (b, a) => { a.hit = 0 };
BEV.upTell = b => { b.tellFlash = .1; snd("boss-tell", { rate: .7 }); bq(b, .3, () => { b.glint = .1 }); glow(b.x, b.y - 70, 80, "rgba(190,230,255,.9)", .3) };
BEV.upCut = (b, a) => { BEV.rendCut(b, a); shake(.3) };
// Mirror echo (phase 2): a phantom repeats the slash 0.5 s later from the far side of the hero.
function mirrorEcho(b) { const x = 2 * BT.x - b.x, y = 2 * BT.y - b.y, face = b.face; if (!walkable(x, y)) return; telegraph(b, { x, y, r: 64, t: .5, snd: 0, glint: 0, col: "170,220,255" });
  bq(b, .5, () => { bfx(b, "fx-blink", x, y - 100, { ms: 40 }); slashFx(x - face * 30, y - 40, face > 0 ? Math.PI : 0, 60, 2.3, "rgba(170,225,255,.8)", .2, 12); snd("swing-heavy", { rate: 1.5, vol: .6 }); areaHit(b, x, y, 64, .8) }) }
BEV.dropAim = (b, a) => { a.fake = Math.random() < 1 / 3; a.faked = 0; a.dx = BT.x; a.dy = BT.y; a.mk = bmark(b, a.dx, a.dy, 70, .85, null, "rgba(170,220,255,.6)") };
function dropTick(b, a, dt) { const left = .85 - a.st; if (left > .25 && !(a.fake && a.faked)) { a.dx = lerp(a.dx, BT.x, 1 - Math.exp(-8 * dt)); a.dy = lerp(a.dy, BT.y, 1 - Math.exp(-8 * dt)) }
  if (a.fake && !a.faked && left < .5) { a.faked = 1; a.st -= .35; a.dx = BT.x; a.dy = BT.y; snd("telegraph", { rate: 1.6 }); popText(a.dx, a.dy - 90, "!", "#dff4ff", true) } // the shadow jumps once, with a tick
  if (a.mk) { a.mk.x = a.dx; a.mk.y = a.dy; a.mk.t = clamp(a.st / .85, 0, .99) * a.mk.life } b.x = a.dx; b.y = a.dy }
BEV.dropHit = (b, a) => { b.x = a.dx; b.y = a.dy; shake(.5); snd("ice-shatter", { rate: .8 }); bfx(b, "fx-blink", b.x, b.y - 100, { ms: 40 }); burst(b.x, b.y - 20, 18, ["#ffffff", "#bfe6ff", "#8fd0ff"], 260, .45, 5); areaHit(b, b.x, b.y, 70, 1.2) };
// Freezing fog: slows; 1.2 s inside builds full chill and freezes the hero for 1 s (mash to break out sooner).
function wraithFog(b, dt) { const F = b.fog; if (!F || !F.length) return; let inF = false;
  for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; if ((f.t += dt) > f.life || b.state !== "fight") { F.splice(i, 1); continue } if (Math.random() < .3) part({ x: f.x + rand(-f.r, f.r), y: f.y + rand(-f.r, f.r) * .6, vy: -rand(5, 20), life: 1, size: 8, col: "rgba(220,240,255,.5)", a: .5 }); if (!P.dead && P.z < 10 && edist(f.x, f.y, P.x, P.y) < f.r) inF = true }
  if (inF) { P.mud = Math.min(P.mud, .6); if ((P.chill = (P.chill || 0) + dt) > 1.2 && !P.pin) { P.chill = 0; popText(P.x, P.y - 90, "FROZEN!", "#bfe6ff", true); snd("ice-shatter"); pinHero(b, { dur: 1, need: 6 }) } } else P.chill = Math.max(0, (P.chill || 0) - dt) }
BEV.rendCut = (b, a) => { if (b.phase > 1 && a.k === "rend" && a.stages[a.si].ev === "rendCut") mirrorEcho(b); const p = bFront(b, a.seq, 2, .8), x = p.x - b.face * 21, y = b.y - 40, g = b.face > 0 ? 0 : Math.PI; // an ice arc over the hit circle (wraith-fx.png has no smear)
  slashFx(x, y, g, 62, 2.3, "rgba(170,225,255,.9)", .2, 14); slashFx(x, y, g, 54, 2.0, "rgba(255,255,255,.95)", .14, 5);
  if (!lowFx()) for (let i = 0; i < 6; i++) { const q = g + rand(-1, 1); part({ x: x + Math.cos(q) * 55, y: y + Math.sin(q) * 30, vx: Math.cos(q) * 140, vy: Math.sin(q) * 80 - 40, life: .35, size: 4, col: pick(["#ffffff", "#bfe6ff", "#8fd0ff"]), add: 1 }) }
  snd("swing-heavy", { rate: 1.3 }); snd("ice-shatter", { rate: 1.4, vol: .5 }) };
BEV.rendNext = (b, a) => { if (++a.n < a.reps) { Object.assign(a, { si: 0, st: 0, hit: 0, repeat: 1 }); enterStage(b, a) } };
// Idle: never walks; blinks to a fresh spot around the hero every 1.2-1.8 s.
function wraithIdle(b, dt) {
  if (b.tp) { if ((b.tp.t -= dt) <= 0) { BEV.tpOut(b); b.x = b.tp.x; b.y = b.tp.y; b.face = BT.x < b.x ? -1 : 1; bfx(b, "fx-blink", b.x, b.y - bLift(b) - 100, { ms: 40 }); b.tp = null } return true }
  if ((b.blinkT = (b.blinkT ?? 1.4) - dt) <= 0) { b.blinkT = rand(1.2, 1.8); const q = spotNear(BT.x, BT.y, 170, 300); if (q) { b.tp = { x: q.x, y: q.y, t: .3 }; bmark(b, q.x, q.y, 34, .3, null, "rgba(200,235,255,.6)"); for (let i = 0; i < 8; i++) part({ x: q.x + rand(-24, 24), y: q.y - rand(0, 70), vy: -rand(20, 50), life: .35, size: 4, col: pick(["#ffffff", "#bfe6ff"]), add: 1 }) } }
  return false;
}
function shardCage(b, n, arm) { // shards in a ring round the hero glow, then fly at where it was; about a third are purple (no parry)
  const q0 = rand(0, 6.283);
  for (let i = 0; i < n; i++) { const q = q0 + i / n * 6.283 + rand(-.15, .15), r = rand(210, 270), x = BT.x + Math.cos(q) * r, y = BT.y - 24 + Math.sin(q) * r * .75, purple = i % 3 === 1;
    bshot(b, purple ? "fx-vshard" : "fx-shard", x, y, Math.atan2(BT.y - 24 - y, BT.x - x) + rand(-.08, .08), 340, { arm: arm + i * rand(.04, .1), r: 9, ghost: 1, life: 2, reflect: !purple, col: purple ? "#c58bff" : "#dff4ff", bfx: { rot: "dir", s: 2 } }) }
}
function glacialLances(b) {
  const x0 = BT.x + (BT.vx || 0) * .3, y0 = BT.y + (BT.vy || 0) * .3, q0 = rand(0, Math.PI), n = nPh(b, [0, 3, 4]); snd("ice-shatter", { rate: .8 });
  bfx(b, "fx-rune", x0, y0, { ground: true, ms: 120, s: 1.5 }); // the frost rune where the lances cross
  for (let i = 0; i < n; i++) { const q = q0 + i * Math.PI / n, c = Math.cos(q), s = Math.sin(q) * .75, L = 360, t = .75 + i * .28, x1 = x0 - c * L, y1 = y0 - s * L, x2 = x0 + c * L, y2 = y0 + s * L;
    telegraph(b, { shape: "line", x: x1, y: y1, x1: x2, y1: y2, w: 44, t, snd: 0, glint: i === 0 ? 1 : 0 });
    bq(b, t, () => { snd("ice-shatter", { rate: 1.3, vol: .6 }); shake(.25); for (let k = 0; k <= 10; k++) { const x = lerp(x1, x2, k / 10), y = lerp(y1, y2, k / 10); burst(x, y - 10, 3, ["#ffffff", "#bfe6ff", "#8fd0ff"], 160, .35, 4) }
      linger(b, .3, () => segHit(b, x1, y1, x2, y2, 26, .9)) }); // live 0.3 s
  }
}
EDEF.decoy = { n: "Frost Wraith", hp: 2, atk: 0, sp: 0, r: 30, h: 140, gold: 0, ai: "decoy", col: "#bcd8f0", col2: "#8fd0ff", parry: false, think: decoyThink, draw: drawDecoy };
function decoyThink(e, dt) { // blinks round the hero, flashes for 0.45 s, then slashes for real
  const t = e.minion && e.minion.tgtP && !e.minion.tgtP.gone ? e.minion.tgtP : P; // multiplayer: whom its Wraith is after; the slash still only checks this game's hero
  if ((e.life -= dt) <= 0) { e.dead = true; e.deadT = 0; e.quiet = 1; burst(e.x, e.y - 60, 14, ["#ffffff", "#bfe6ff"], 200, .4, 4); if (e.shard && e.minion && e.minion.state === "fight") { const o = BT; BT = t; try { bshot(e.minion, "fx-vshard", e.x, e.y - 60, towardP(e.minion, e.x, e.y - 60), 230, { arm: .35, r: 9, home: 1.6, homeT: 1.2, reflect: false, col: "#c58bff", bfx: { rot: "dir", s: 2 } }) } finally { BT = o } } return } // v2: it bursts into a homing shard
  e.face = t.x < e.x ? -1 : 1; e.swing -= dt;
  if (e.fakeT > 0 && (e.fakeT -= dt) <= 0) { e.swing = .18; snd("swing-heavy", { rate: 1.3, vol: .35 }); slashFx(e.x + e.face * 40, e.y - 60, e.face > 0 ? 0 : Math.PI, 60, 2, "rgba(200,235,255,.8)", .2, 8);
    if (!P.dead && dist(e.x + e.face * 40, e.y, P.x, P.y) < 70) hurtPlayer(e.atk, e) }
  if ((e.tpT -= dt) <= 0) { e.tpT = rand(1, 1.6); const q = spotNear(t.x, t.y, 90, 200); if (q) { burst(e.x, e.y - 60, 10, ["#ffffff", "#bfe6ff"], 180, .35, 4); e.x = q.x; e.y = q.y; e.fakeT = .45; e.face = t.x < e.x ? -1 : 1; snd("boss-teleport", { vol: .5 }); if (e.minion) telegraph(e.minion, { x: e.x + e.face * 40, y: e.y, r: 70, t: .45, glint: 0, snd: 0 }) } }
}
function drawDecoy(e) { // no shadow, so the real one stands out
  if (e.dead) return; const A = BATL.wraith, y = e.y - 18 - Math.sin(e.anim * 2.4) * 4;
  const [seq, i] = e.swing > 0 ? ["atk-claw", 2] : e.fakeT > 0 ? ["atk-claw", 0] : ["idle", Math.floor(e.anim * 1000 / 210) % bCount("wraith", "idle")];
  drawBFrame("wraith", seq, i, e.x, y, BCFG.wraith.scale * (seq.startsWith("atk-") && A ? A.j.atkScale : 1), e.face, { alpha: .92, tint: e.fakeT > 0 || e.flash > 0 ? "#ffffff" : null, tintA: .8 });
}

// Twin Wraith: the clone body wakes beside the hero with the Wraith's current HP, already in its last phase and enraged.
function summonClone(b) {
  const c = b.mates[0]; if (!c || c.state !== "gone") return; const q = spotNear(BT.x, BT.y, 170, 300) || { x: b.x, y: b.y };
  c.mhp = Math.max(1, Math.ceil(b.hp)); clearBossStuff(c); resetBoss(c);
  Object.assign(c, { state: "fight", x: q.x, y: q.y, phase: b.cfg.phases.length + 1, enraged: true, cd: 1, face: BT.x < q.x ? -1 : 1 });
  if (window.NET) NET.summon(c); snd("boss-teleport"); bfx(c, "fx-blink", c.x, c.y - bLift(c) - 100, { ms: 45 }); burst(c.x, c.y - 60, 24, ["#ffffff", "#bfe6ff", "#ff7a7a"], 260, .5, 5); popText(c.x, c.y - c.h - 20, "TWIN WRAITH!", "#ff3a3a", true);
}

/* ---------- Frost Yeti ---------- */
function icicleAt(b, x, y) {
  const tell = .8; BFX.push({ x, y: y - 400, t: 0, life: tell, vx: 0, vy: 400 / tell, owner: b, draw: e => { cx.fillStyle = "#dff4ff"; cx.beginPath(); cx.moveTo(e.x - 9, e.y - 46); cx.lineTo(e.x + 9, e.y - 46); cx.lineTo(e.x, e.y); cx.fill(); cx.fillStyle = "#ffffff"; cx.fillRect(e.x - 3, e.y - 42, 3, 22) } });
  bmark(b, x, y, 46, tell, () => { snd("ice-shatter", { rate: 1.2, vol: .7 }); shake(.25); areaHit(b, x, y, 46, 1); bfx(b, "fx-spikes", x, y, { ms: 80, s: 1 }); burst(x, y - 20, 14, ["#ffffff", "#bfe6ff", "#8fd0ff"], 220, .4, 5);
    if (b.props.filter(o => !o.gone).length < 6 && dist(x, y, P.x, P.y) > 44 && walkable(x, y)) b.props.push({ x, y, r: 22, kind: "pillar", seed: rand(0, 6) }) }, "rgba(200,230,255,.55)");
}
function yetiSlide(b, a, dt) {
  if ((a.wait = (a.wait || 0) - dt) > 0) return;
  const r = runStep(b, a, dt, 600, 1.2, ["#ffffff", "#dff4ff"]); if (r === "parry") return endAct(b, true);
  for (const o of b.props) if (!o.gone && dist(b.x, b.y, o.x, o.y) < b.r * .7 + o.r) { // bounce off the pillar and smash it
    o.gone = 1; snd("ice-shatter"); shake(.4); burst(o.x, o.y - 30, 20, ["#ffffff", "#bfe6ff", "#8fd0ff"], 260, .5, 6);
    const n = Math.atan2(b.y - o.y, b.x - o.x); a.ang = 2 * n - a.ang + Math.PI; a.hit = 0; if (++a.bounces > 2) return jumpStage(b, a, 3); bounceTg(b, a, 600);
  }
  if (r === "wall") { wallSlam(b); jumpStage(b, a, 3) }
}
// WALL SLAM: the cave shakes, icicles fall near the impact and the Yeti is dazed 1.5 s.
function wallSlam(b) { shake(.7); snd("boss-slam", { rate: .9 }); burst(b.x, b.y - 40, 18, ["#ffffff", "#bfe6ff"], 240, .5, 6); for (let i = 0; i < 4; i++) { const q = spotNear(b.x, b.y, 70, 230); if (q) bq(b, i * .12, () => icicleAt(b, q.x, q.y)) } b.dazeReq = 1 }
function yetiRoll(b, a, dt) {
  b.rot += b.face * 14 * dt; const r = runStep(b, a, dt, a.n3 ? 640 : 500, 1.1, ["#ffffff", "#dff4ff"]); if (r === "parry") return endAct(b, true);
  for (const o of b.props || []) if (!o.gone && dist(b.x, b.y, o.x, o.y) < b.r * .7 + o.r) { o.gone = 1; snd("ice-shatter"); wallSlam(b); b.rot = 0; return endAct(b, true) }
  if (r === "wall") { b.rot = 0; wallSlam(b); endAct(b, true) }
  if (a.st >= a.stages[a.si].d / a.spd - dt) b.rot = 0;
}
function crackFloor(b) {
  shake(.7); snd("boss-slam"); snd("ice-shatter", { rate: .7 });
  for (let i = 0; i < nPh(b, [0, 5, 7]); i++) { const q = i ? { x: BT.x + rand(-200, 200), y: BT.y + rand(-140, 140) } : ahead(.8, .8, 20), x = q.x, y = q.y; if (!walkable(x, y)) continue;
    bmark(b, x, y, 50, .8, () => { areaHit(b, x, y, 50, .8); bfx(b, "fx-spikes", x, y, { ms: 80, s: 1.1 }); b.holes.push({ x, y, r: 50, t: 0 }); burst(x, y - 6, 12, ["#ffffff", "#bfe6ff", "#3a6aa8"], 200, .4, 5) }, "rgba(255,90,90,.45)") }
}
function yetiArena(b, dt) {
  if (!b.props) { b.props = []; b.holes = []; b.wall = null }
  propsBlock(b);
  for (let i = b.holes.length - 1; i >= 0; i--) { const h = b.holes[i]; if ((h.t += dt) > 4) { b.holes.splice(i, 1); continue }
    if (P.z < 10 && edist(h.x, h.y, P.x, P.y) < h.r * .8) { P.mud = .5; if ((b.holeTk = (b.holeTk || 0) - dt) <= 0) { b.holeTk = .5; hurtPlayer(b.atk * .35, { x: h.x, y: h.y, noJump: 1 }, "area") } } }
  if (b.phase > 2) P.ice = 1;
  if (b.dazeReq && b.state === "fight" && b.mode !== "phase") { b.dazeReq = 0; if (b.act) endAct(b, true); b.stagger = 1.5; if (window.NET) NET.stg(b, 1.5); popText(b.x, b.y - b.h - 20, "DAZED!", "#ffe27a", true) }
  const w = b.wall; if (w) { w.r = Math.max(300, w.r - 13 * dt); const d = dist(P.x, P.y, b.hx, b.hy);
    if (d > w.r) { moveEnt(P, (b.hx - P.x) / d * 160 * dt, (b.hy - P.y) / d * 160 * dt); if ((w.tk -= dt) <= 0) { w.tk = .6; hurtPlayer(b.atk * .3, { x: P.x, y: P.y, noJump: 1 }, "area") } } }
}

/* ---------- Ground layer and overlay (drawn by js/ui.js) ---------- */
function drawBossGround() {
  for (const b of BOSSES) { if (b.cfg.groundAll) b.cfg.groundAll(b); /* drawn in every state (the Keys ship) */ if (b.state !== "fight") continue;
    if (b.cfg.ground) b.cfg.ground(b);
    if (b.mines) for (const m of b.mines) { const on = m.t > .5; if (drawBFrame(b.id, "fx-mine", on && Math.floor(T * 3) % 2 ? 1 : 0, m.x, m.y, bScale(b, "fx-mine"), 1, { alpha: on ? 1 : .5 })) continue; cx.fillStyle = on ? "#5a8a3a" : "rgba(90,138,58,.5)"; for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.moveTo(m.x + i * 7 - 3, m.y); cx.lineTo(m.x + i * 7 + 3, m.y); cx.lineTo(m.x + i * 7, m.y - 12 - (i ? 0 : 5)); cx.fill() } }
    if (b.holes) for (const h of b.holes) { const a = Math.min(1, h.t * 4, (4 - h.t) * 2); cx.globalAlpha = a; cx.fillStyle = "#1e4678"; cx.beginPath(); cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, 6.283); cx.fill(); cx.strokeStyle = "#dff4ff"; cx.lineWidth = 3; cx.stroke(); cx.strokeStyle = "rgba(160,210,255,.5)"; cx.beginPath(); cx.ellipse(h.x, h.y, h.r * (.4 + .3 * Math.sin(T * 3)), h.r * .3, 0, 0, 6.283); cx.stroke(); cx.globalAlpha = 1 }
    if (b.pits) for (const p of b.pits) { const ry = .6, fade = Math.min(1, (p.warn + p.life - p.t) * 2); cx.save(); cx.translate(p.x, p.y); cx.globalAlpha = fade;
      if (p.t < p.warn) { const k = p.t / p.warn; cx.strokeStyle = `rgba(200,150,80,${.3 + .5 * k})`; cx.lineWidth = 3; cx.setLineDash([10, 8]); cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * ry, 0, 0, 6.283); cx.stroke(); cx.setLineDash([]); // sand swirl: the warning
        for (let i = 0; i < 3; i++) { const q = T * 5 + i * 2.094; cx.beginPath(); for (let j = 0; j <= 10; j++) { const u = j / 10, r = p.r * k * (1 - u * .8), w = q + u * 3; cx.lineTo(Math.cos(w) * r, Math.sin(w) * r * ry) } cx.stroke() } }
      else if (bCount(b.id, "fx-pit")) { const i = p.warn + p.life - p.t < .5 ? 5 : 2 + Math.floor(T * 8) % 3; cx.fillStyle = "rgba(90,56,26,.6)"; cx.beginPath(); cx.ellipse(0, 0, p.r * .9, p.r * ry * .9, 0, 0, 6.283); cx.fill(); drawBFrame(b.id, "fx-pit", i, 0, 0, 2 * p.r / (bFrame(b.id, "fx-pit", 3)[2] * bK(b.id)), 1) } // quicksand art over a dark bed (sand art alone vanishes on sand): sinks in a loop, closes at the end
      else { cx.fillStyle = "rgba(110,72,36,.78)"; cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * ry, 0, 0, 6.283); cx.fill(); cx.strokeStyle = "rgba(240,200,140,.8)"; cx.lineWidth = 2; cx.stroke(); // quicksand: rings sink to the middle
        for (let i = 0; i < 3; i++) { const r = p.r * (1 - ((T * .7 + i / 3) % 1)); cx.strokeStyle = `rgba(60,36,16,${.7 * r / p.r})`; cx.beginPath(); cx.ellipse(0, 0, r, r * ry, 0, 0, 6.283); cx.stroke() } }
      cx.restore() }
  }
}
// Props stand in the world and sort by y with everything else.
function drawProp(b, o) {
  if (o.draw) return o.draw(b, o);
  shadow(o.x, o.y, o.r * 1.1, .3); const x = Math.round(o.x), y = Math.round(o.y), R = (c, a, q, w, h) => { cx.fillStyle = c; cx.fillRect(x + a, y + q, w, h) };
  if (o.kind === "tree") { R("#6a4a2a", -6, -40, 12, 40); const s = Math.sin(T * 1.5 + o.seed) * 2; cx.fillStyle = "#3a6a3a"; cx.beginPath(); cx.arc(x + s, y - 58, 30, 0, 6.283); cx.fill(); cx.fillStyle = "#5a8a3a"; cx.beginPath(); cx.arc(x + s - 8, y - 66, 18, 0, 6.283); cx.fill(); cx.fillStyle = "#8ac86a"; cx.fillRect(x + s - 14, y - 74, 6, 6) }
  else if (o.kind === "rock") { R("#5a5a6a", -24, -26, 48, 26); R("#7a7a8a", -18, -34, 34, 14); R("#9a9aaa", -12, -32, 10, 4) }
  else { R("#8fb8e0", -18, -76, 36, 76); R("#dff4ff", -14, -80, 28, 8); R("#ffffff", -10, -70, 5, 50); R("#bfe6ff", 6, -60, 4, 30) } // ice pillar
}
// After the world: sandstorm haze, snow wall, held-hero prompts.
function bossOverlay() {
  const [vx, vy, vw, vh] = camView();
  for (const b of BOSSES) { if (b.state !== "fight") continue;
    if (b.cfg.overlay) b.cfg.overlay(b, vx, vy, vw, vh);
    if (b.cfg.storm && b.enraged) { cx.fillStyle = "rgba(205,160,95,.26)"; cx.fillRect(vx, vy, vw, vh) } // sandstorm
    if (b.wall) { cx.strokeStyle = "rgba(240,248,255,.85)"; cx.lineWidth = 40; cx.beginPath(); cx.arc(b.hx, b.hy, b.wall.r + 20, 0, 6.283); cx.stroke(); cx.strokeStyle = "rgba(200,225,255,.6)"; cx.lineWidth = 6; cx.setLineDash([18, 12]); cx.beginPath(); cx.arc(b.hx, b.hy, b.wall.r, 0, 6.283); cx.stroke(); cx.setLineDash([]) }
  }
  const s = P.pinS; if (!s) return;
  if (s.sand) { const k = Math.min(1, s.t / s.D), now = s.t > s.D - s.W && !s.tried; cx.strokeStyle = now ? "#ffe27a" : s.tried ? "rgba(255,90,60,.8)" : "rgba(255,255,255,.85)"; cx.lineWidth = now ? 5 : 3; cx.beginPath(); cx.ellipse(P.x, P.y, 90 - 60 * k, (90 - 60 * k) * .6, 0, 0, 6.283); cx.stroke();
    cx.font = "bold 16px 'Pixelify Sans',monospace"; cx.textAlign = "center"; cx.fillStyle = now ? "#ffe27a" : "#ffffff"; cx.fillText(now ? "DASH NOW!" : s.tried ? "STUCK" : "WAIT FOR IT…", P.x, P.y - 96) }
  if (s.need) { const k = s.mash / s.need, r = 26 + 54 * Math.max(0, 1 - s.t / s.dur), j = rand(-2, 2); cx.strokeStyle = "rgba(20,6,16,.55)"; cx.lineWidth = 6; cx.beginPath(); cx.ellipse(P.x + j, P.y, r, r * .6, 0, 0, 6.283); cx.stroke(); cx.strokeStyle = "rgba(255,90,60,.95)"; cx.lineWidth = 3; cx.stroke(); /* struggle timer: the ring closes when the hold hits */ cx.font = "bold 16px 'Pixelify Sans',monospace"; cx.textAlign = "center"; cx.fillStyle = Math.floor(T * 8) % 2 ? "#ffe27a" : "#ffffff"; cx.fillText("MASH ATTACK!", P.x, P.y - 96); cx.fillStyle = "#1a1230"; cx.fillRect(P.x - 30, P.y - 90, 60, 7); cx.fillStyle = "#ffe27a"; cx.fillRect(P.x - 29, P.y - 89, 58 * k, 5) }
}

/* ---------- Controller ---------- */
// A beaten fight comes back 3 minutes (real time) after its last body fell: online for everyone at once (the world
// server's timer, NET.down), solo from me.bossT. me.bosses keeps the progress.
const RESPAWN = 3 * 60 * 1000, bossDown = b => window.NET && NET.on ? (NET.down[b.lead.id] || 0) > Date.now() : Date.now() - ((me.bossT || {})[b.lead.id] || 0) < RESPAWN;
// Empowered: every 20 minutes one showcase boss (the same one on every client, from the clock) wakes with +30% HP,
// +15% damage and a gold aura. It changes only while the boss sleeps or respawns.
const EMP_IDS = ["golem", "dragon", "stag", "pharaoh", "wraith", "keys"], EMP_MS = 20 * 60 * 1000;
const isEmp = b => EMP_IDS[Math.floor(Date.now() / EMP_MS) % EMP_IDS.length] === b.lead.id;
function resetBoss(b) {
  if (b.cfg && b.cfg.scale0) courtEnd(b); // shrunk mid-court
  const c = b.cfg = BCFG[b.id];
  b.base ??= { mhp: b.mhp0, atk: b.atk, n: b.n }; b.emp = isEmp(b); // the empowered numbers are set from the boss's own
  b.mhp0 = Math.round(b.base.mhp * (b.emp ? 1.3 : 1)); b.atk = Math.round(b.base.atk * (b.emp ? 1.15 : 1)); b.n = (b.emp ? "Empowered " : "") + b.base.n;
  Object.assign(b, { x: b.hx, y: b.hy, mhp: b.mhp0, hp: b.mhp0, lastHp: b.mhp0, glint: 0, srvHp: undefined, poise: 0, state: b.clone || bossDown(b) ? "gone" : "sleep", t: 0, cd: 1.5, act: null, face: -1, flash: 0, tellFlash: 0, stagger: 0, inv: false, z: 0, vz: 0, dead: false, boss: true, phase: 1, anim: 0,
    r: c.r, h: c.h, hw: c.hw, hh: c.hh, hide: false, step: 0, mode: "idle", modeT: 0, q: [], cds: {}, clock: 0, hist: [], nextK: null, jump: null, mound: null, moving: false, rot: 0,
    props: null, mines: [], pits: [], bond: 0, flipped: 0, flipReq: 0, sporeT: 0, spin2: false, postsPh: 0, thump: null, noise: 0, hear: null, fog: null, heat: 0, tail2: 0, sinkT: 0, sandT: 2, holes: null, wall: null, royal: null, tp: null, blinkT: 1.4, crackT: 0, enraged: false, clangT: 0, spawnT: 1.5, grief: false, nb: null }); // nb: state of the newer bosses (js/newbosses.js)
  if (!walkable(b.x, b.y)) { const q = spotNear(b.x, b.y, 10, 120); if (q) { b.x = b.hx = q.x; b.y = b.hy = q.y } }
}
// Fights with more than one body: team is every body, mates the others, lead the one that wakes and names the fight.
// The Wraith's clone sleeps as "gone" until the Wraith enrages (summonClone).
for (const g of [["scarab", "scarabking"], ["boar", "boar2", "boar3"], ["wraith", "wraithclone"]]) { const team = g.map(id => BOSSES.find(b => b.id === id)); for (const b of team) Object.assign(b, { team, mates: team.filter(x => x !== b), lead: team[0] }) }
BOSSES.forEach(b => {
  if (!b.team) Object.assign(b, { team: [b], mates: [], lead: b });
  b.mhp0 ??= b.mhp; // its own max HP; more players scale it up during a fight
  resetBoss(b);
  b.onParry = perfect => { b.stagger = perfect ? 1.6 : 1.1; if (b.act) endAct(b, true); if (b.cfg.onParried) b.cfg.onParried(b, perfect); dealDmg(b, perfect ? 2 : 1, { kb: 0, stop: 0, noCounter: 1 }); popText(b.x, b.y - b.h - 20, "STAGGER", "#ffe27a", true); if (window.NET) NET.stg(b, b.stagger) };
  b.immune = o => !!(b.cfg.immune && b.cfg.immune(b, o));
  b.dmgMul = o => (b.cfg.dmgMul ? b.cfg.dmgMul(b, o) : 1) * weakMul(b, o);
});
{ const q = BOSSES.find(b => b.id === "scarab"), k = BOSSES.find(b => b.id === "scarabking"); q.partner = k; k.partner = q } // the Queen's marks and eggs talk to the King
function clearBossStuff(b) { // projectiles, hazards, effects, minions and queued events that belong to this boss
  b.sporeT = 0; if (b.cfg.scale0) courtEnd(b);
  for (let i = PROJ.length - 1; i >= 0; i--) if (PROJ[i].from === b && !PROJ[i].mine) PROJ.splice(i, 1);
  for (let i = HAZ.length - 1; i >= 0; i--) if (HAZ[i].from === b) HAZ.splice(i, 1);
  for (let i = BFX.length - 1; i >= 0; i--) if (BFX[i].owner === b) BFX.splice(i, 1);
  FOES = FOES.filter(e => e.minion !== b);
  if (P.pinS && P.pinS.b === b) freeHero();
  b.q.length = 0; b.jump = null;
}
function resetFoes() { FOES = []; PROJ.length = 0; HAZ.length = 0; BFX.length = 0; freeHero(); BOSSES.forEach(resetBoss); activeBoss = null; CINE = null; if (window.UI) UI.music() }
const liveMate = b => b.mates.find(m => !m.dead && m.state !== "gone"), mateAlive = b => !!liveMate(b);
function bossDie(b) {
  if (window.NET && NET.hold(b)) return; // online the world server decides when it dies (bdie), so it can only die once
  if (b.act) endAct(b, true); clearBossStuff(b); if (b.cfg.onDie) b.cfg.onDie(b);
  b.dead = true; b.state = "dying"; b.t = DIE; b.hide = false; b.inv = true; b.z = 0; b.rot = 0; b.props = null;
  shake(.25); snd("boss-roar", { rate: .7, vol: .7 }); // a short fall, no slow motion, flashes or explosions
  const m = liveMate(b); if (m) { activeBoss = m; if (m.cfg.onMateDie) m.cfg.onMateDie(m, b); return } // the fight goes on
  b.lead.netWin = !!(window.NET && NET.on && NET.eng[b.lead.id]); // online: the server's kill message hands out the loot (bossWin)
  if (!b.lead.netWin) (me.bossT ||= {})[b.lead.id] = Date.now();
  FOES.forEach(e => { if (!e.dead && e.minion) { e.quiet = 1; killFoe(e) } });
}
const DIE = .8; // seconds a beaten boss takes to fall (four death frames)
// Speed of everything a boss does: its base pace, +15 % per phase.
const bPace = b => (b.cfg.pace || 1) * (1 + .15 * (b.phase - 1)) * (b.enraged ? 1.35 : 1) * (1 + .1 * (b.bond || 0)); // bond: the Boars' pack bond
// Enraged (last third of HP): almost no idle, so the punish windows are only the recoveries.
const idleT = b => (b.enraged ? rand(.1, .25) : nPh(b, b.cfg.idle) * rand(.85, 1.15) * (b.cfg.v2 && !(b.id.startsWith("boar") && b.phase < 2) ? .75 : 1)) * restK(b); // v2: shorter rests (not the tutorial boars' first phase)
function startAct(b, k) {
  const d = b.cfg.atk[k], spd = bPace(b), a = { k, def: d, seq: (b.enraged && d.eseq) || d.seq || "atk-" + k, si: 0, st: 0, spd, rspd: 1 + (spd - 1) * .4, n: 0, hit: 0 }; // recoveries shrink less than tells: punish windows stay
  a.stages = d.stages ? d.stages(b, a) : std(...d.t);
  const tell = a.stages.filter(s => s.tell).reduce((s, q) => s + q.d, 0) / spd; a.tellK = d.quick || !tell ? 1 : Math.max(1, .4 / tell); // every tell lasts at least 0.4 s, except quick moves
  a.tellTot = tell * a.tellK; a.tellEl = 0; a.lastTell = a.stages.findIndex((s, i) => tellEnd(a, i)); // the end of the first warning: the move's own telegraphs start there
  if (d.tg && a.lastTell >= 0) { const st = a.stages[a.lastTell], m = .35 * spd / a.tellK; if (st.d < m) { a.tellTot += (m - st.d) / spd * a.tellK; st.d = m } } // those shapes stay up at least 0.35 s, even at enraged pace
  if (a.lastTell >= 0 && !d.quick && !b.pun && Math.random() < heldP(b, d)) { a.held = 1; a.stages[a.lastTell] = Object.assign({}, a.stages[a.lastTell], { d: a.stages[a.lastTell].d + .3 * spd / a.tellK }); a.tellTot += .3 } // HELD: the same move, 0.3 s later
  b.pun = 0; b.act = a; b.mode = "atk"; b.hist.unshift(k); b.hist.length = 2; b.face = BT.x < b.x ? -1 : 1; enterStage(b, a);
  if (window.NET) NET.act(b, k); // multiplayer: the owner tells the other players' games
}
const tellEnd = (a, i) => !!a.stages[i].tell && !(a.stages[i + 1] || {}).tell; // the last warning stage before a hit
// The aim a move shows in its telegraph and then uses (one per target): fixed when the warning starts, so it is dodgeable.
const aimAt = (a, fn) => { const m = (a.aimFor ||= new Map()); if (!m.has(BT)) m.set(BT, fn()); return m.get(BT) };
function enterStage(b, a) {
  const st = a.stages[a.si]; b.hide = !!st.hide; b.inv = !!(st.inv || st.hide); a.live = 0; if (st.seq) a.seq = st.seq;
  if (st.tell && !(a.stages[a.si - 1] || {}).tell) a.tellEl = 0; if (tellEnd(a, a.si)) a.gl = 0; if (a.si === a.lastTell) a.tgOn = 0; // a looping move (charges, rend strings) warns again each time
  if (a.si === 0 && !a.repeat) { b.tellFlash = .1; snd("boss-slam", { rate: 2, vol: .25 }) } // every attack opens with a white flash and a tick
  if (st.ev) { const f = a.def[st.ev] || BEV[st.ev]; if (f) { f(b, a); if (st.ev === "strike" && a.def.multi && b.xT) for (const t of b.xT) { const o = BT; BT = t; try { f(b, a) } finally { BT = o } } } } // multi: the move also aims at each extra target
  if (a.si === a.lastTell && a.def.tg && !a.tgOn) { a.tgOn = 1; const left = st.d / a.spd * a.tellK, L = [].concat(a.def.tg(b, a) || []); // the move's own danger shapes (js/worldboss.js telegraph)
    if (a.def.multi && b.xT) for (const t of b.xT) { const o = BT; BT = t; try { L.push(...[].concat(a.def.tg(b, a, t) || [])) } finally { BT = o } }
    a.tgH = L.map((o, i) => { const h = telegraph(b, Object.assign({ t: left + (o.more || 0), snd: i ? 0 : 1 }, o)); h.own = !!o.at; return h }) }
  if (a.held && a.si === a.lastTell) { snd("boss-roar", { rate: .55, vol: .35 }); bq(b, .12, () => { b.glint = .1 }) } // the held timing: a low growl and an early glint
}
function endAct(b, cancelled) {
  const a = b.act; if (!a) return; b.act = null; b.hide = false; b.inv = false; b.mode = "idle"; b.modeT = 0; b.jump = null; b.z = 0; b.rot = 0;
  if (b.mound) { b.mound.life = 0; b.mound = null }
  if (P.pinS && P.pinS.b === b) freeHero();
  b.cds[a.k] = b.clock + (a.def.cd ?? 2) / a.spd * (b.enraged ? .5 : 1) * restK(b);
  let nx = !cancelled && a.def.next && a.def.next(b, a);
  if (!nx && !cancelled && a.dodged && !b.follow && b.cfg.punish && Math.random() < punishP(b, a.dodged > 1)) { const L = b.cfg.punish.filter(k => k !== a.k && b.cfg.atk[k] && (b.cfg.atk[k].ph || 1) <= b.phase && (!b.cfg.atk[k].can || b.cfg.atk[k].can(b))); if (L.length) { nx = pick(L); b.pun = 1 } } // DODGE PUNISH (no held timing on it: it must land in the refill window)
  if (nx && b.cfg.atk[nx]) { b.nextK = nx; b.cd = rand(.05, .15); return } // combo: the next move follows with no idle
  b.cd = idleT(b);
}
function runAct(b, a, dt) {
  const st = a.stages[a.si]; a.st += dt; if (st.tell) a.tellEl += dt;
  if (st.face && !b.jump) b.face = BT.x < b.x ? -1 : 1;
  if (!a.gl && tellEnd(a, a.si) && st.d / a.spd * a.tellK - a.st < .07) { a.gl = 1; b.glint = .1 } // the eye flash, 1-2 frames before the hit
  if (a.tgH && a.si === a.lastTell && !a.def.noTrack && st.d / a.spd * a.tellK - a.st > lockT(b)) retrack(b, a); // late tracking
  if (!st.tell && !st.rec && P.dash > 0 && dist(P.x, P.y, b.x, b.y) < 520) a.dodged = Math.max(a.dodged || 0, P.charges <= 0 ? 2 : 1); // dashed through the hit: the follow-up may come
  if (st.tick) st.tick(b, a, dt);
  if (b.act !== a || a.stages[a.si] !== st) return; // the tick ended the attack or moved it on (wall bump, parry, grab)
  if (a.def.tick) a.def.tick(b, a, dt);
  const h = a.def.hit;
  if (h && st.live && !a.hit) { // melee hitbox: live on the strike and follow-through frames only, one hit per swing
    const p = bFront(b, a.seq, stageFrame(st, a.st, a.spd), .8), hx = p.x - b.face * h.r * .35, hy = h.ground ? b.y - 10 : p.y;
    a.box = { x: hx, y: hy, r: h.r };
    if (!P.dead && (b.cfg.v2 || P.z < (h.ground ? 12 : 40)) && dist(hx, hy, P.x, P.y - 24) < h.r + 12) { const r = hurtPlayer(b.atk * h.dmg, b, h.kind); if (r) a.hit = 1; if (b.act !== a) return }
  } else a.box = null;
  if (a.st >= st.d / (st.rec ? a.rspd : a.spd) * (st.tell ? a.tellK : 1) && !b.jump) {
    a.si = st.to !== undefined && a.loop ? st.to : a.si + 1; a.st = 0; a.loop = 0;
    if (a.si >= a.stages.length) return endAct(b);
    enterStage(b, a);
  }
}
// Phase change, or (same n) the enrage at a third of HP. Both open with a 1.5 s invulnerable roar.
function enterPhase(b, n) {
  const up = n > b.phase, enr = !b.enraged && b.hp < b.mhp / 3; if (enr) b.enraged = true;
  if (b.act) endAct(b, true); b.phase = n; b.mode = "phase"; b.modeT = 0; b.inv = true; b.cd = .6; b.nextK = null;
  hitstop(.25); snd("boss-roar", { rate: (b.roar || .8) * 1.1, vol: 1.3 }); shake(.8); if (!lowFx()) flash(.35, b.col); slowmo(.6, .35); FX.zoom = .1;
  ring(b.x, b.y - b.h * .4, 20, 260, "#ffffff", .6, 7); bq(b, .15, () => ring(b.x, b.y - b.h * .4, 20, 350, "#ff7a5a", .6, 7));
  burst(b.x, b.y - b.h * .5, 30, [b.col, "#ff7a5a", "#ffffff"], 380, .7, 6); popText(b.x, b.y - b.h - 30, (up && (b.cfg.phaseTxt || {})[n]) || (enr ? "ENRAGED!" : "FURY!"), enr ? "#ff3a3a" : "#ff7a5a", true);
  if (up && b.cfg.onPhase) b.cfg.onPhase(b, n);
  if (enr && b.cfg.onEnrage) b.cfg.onEnrage(b);
}
function leash(b) { for (const x of b.team) { clearBossStuff(x); resetBoss(x) } if (b.team.includes(activeBoss)) { activeBoss = null; if (window.UI) UI.music() } }
function updBosses(dt) {
  updBFX(dt); P.mud = 1; P.ice = 0;
  if (DEV && DEV.god && mode === "game") me.hp = stats().mhp;
  for (const b of BOSSES) {
    if (b.state === "sleep" && b === b.lead && b.emp !== isEmp(b)) b.team.forEach(resetBoss);
    if (b.state === "gone") { if (b === b.lead && !bossDown(b) && b.team.every(x => x.state === "gone")) { b.team.forEach(resetBoss); if (b.state !== "gone") { b.lead.netWin = false; toastMsg((b.tn || b.n) + " has returned!"); snd("boss-respawn") } } continue }
    const c = b.cfg; b.flash -= dt; b.tellFlash -= dt; b.glint -= dt; b.anim += dt; b.modeT += dt; b.clock += dt; b.clangT -= dt;
    for (let i = b.q.length - 1; i >= 0; i--) { const e = b.q[i]; if ((e.t -= dt) <= 0) { b.q.splice(i, 1); e.fn() } }
    if (b.state === "dying") {
      b.t -= dt;
      if (b.t <= 0) { b.state = "gone"; smoke(b.x, b.y - b.h / 3, "#d8c8e0", .4); if (activeBoss === b) activeBoss = null;
        if (!mateAlive(b) && !b.lead.netWin) bossWin(b.lead) } // solo: this player's kill (online: js/net.js, on the server's word)
      continue;
    }
    const dp = dist(b.x, b.y, P.x, P.y); BT = b.tgtP && !b.tgtP.gone ? b.tgtP : P; // BT: whom it is after (multiplayer, js/net.js)
    if (b.state === "sleep") { if (dp < 420 && !P.dead && !CINE && !(window.NET && NET.on && (NET.own[b.lead.id] || NET.id) !== NET.id)) wake(b); continue } // a fight another player is in: join it (NET.tryJoin), no intro
    if (b.state === "intro") { awaken(b, dt); continue }
    if (dp > 1100 || P.dead) { if (!P.dead) toastMsg("The " + b.n + " lost interest…"); leash(b); continue }
    // Poise: damage dealt quickly piles up; past the limit the boss staggers for 2 s. A charged slash in its recovery counts double.
    const lost = b.lastHp - b.hp; b.lastHp = b.hp;
    if (lost > 0) b.poise += lost * (P.atkT > 0 && P.chgLv >= 2 && (!b.act || b.act.stages[b.act.si].rec) ? 2 : 1);
    b.poise = Math.max(0, b.poise - b.mhp * .025 * dt);
    if (!b.follow && b.poise > b.mhp * (c.poise || .1) && b.mode !== "phase" && !b.hide && !(b.stagger > 0)) { b.poise = 0; if (b.act) endAct(b, true); b.stagger = 2; if (window.NET) NET.stg(b, 2); popText(b.x, b.y - b.h - 20, "POISE BROKEN!", "#ffe27a", true); snd("boss-slam", { rate: .8, vol: .7 }); shake(.4) }
    if (c.always) c.always(b, dt, dp);
    const want = 1 + c.phases.filter(v => b.hp < b.mhp * v).length;
    if (want > b.phase) { enterPhase(b, want); continue }
    if (!b.enraged && b.hp < b.mhp / 3) { enterPhase(b, b.phase); continue }
    if (b.enraged && Math.random() < dt * 14) part({ x: b.x + rand(-b.r, b.r), y: b.y - rand(10, b.h), vx: rand(-15, 15), vy: -rand(50, 110), life: .5, size: 4, col: pick(["#ff5a4a", "#ffb070"]), add: 1 });
    if (b.mode === "phase") { if (b.modeT > 1.5) { b.mode = "idle"; b.inv = false } continue } // 1.5 s invulnerable roar
    if (b.jump) updJump(b, dt);
    if (b.stagger > 0) { b.stagger -= dt; b.mode = "stagger"; if (b.act) endAct(b, true); continue }
    if (b.mode === "stagger") { b.mode = "idle"; b.cd = Math.min(b.cd, idleT(b) * .6) }
    if (b.act) { runAct(b, b.act, dt); continue }
    // Idle: deciding. It stands and watches the hero; this is the free-hit window.
    b.face = BT.x < b.x ? -1 : 1; b.moving = false;
    if (b.follow) { NET.follow(b, dt); continue } // multiplayer: another player's game picks this boss's moves (js/net.js)
    if (c.idleTick && c.idleTick(b, dt, dp)) continue;
    if ((b.cd -= dt) > 0) continue;
    if (!b.nextK && c.busy && c.busy(b)) { b.cd = .2; continue } // e.g. the Boar pack: at most two attack at once
    if (window.NET) NET.pick(b); // multiplayer: whom to go after next
    const k = b.nextK || chooseAct(b, dist(b.x, b.y, BT.x, BT.y)); b.nextK = null;
    if (k) { startAct(b, k); continue }
    if (c.noWalk) { b.blinkT = 0; b.cd = .3; continue } // the Wraith blinks closer instead of walking
    const a = Math.atan2(BT.y - b.y, BT.x - b.x), s = Math.max(c.v2 ? 125 : 0, c.spd * 1.5) * bPace(b) * dt; // v2: bosses walk 125-170 px/s moveEnt(b, Math.cos(a) * s, Math.sin(a) * s); b.moving = true; // nothing in reach: close in
  }
}
// Picks the next move: in range, off cooldown, allowed this phase, never the same move three times in a row; weighted.
function chooseAct(b, dp) {
  const h = b.hist, ok = ([k, d]) => (d.ph || 1) <= b.phase && (!d.until || b.phase <= d.until) && dp >= d.rng[0] && dp <= d.rng[1] && !(b.cds[k] > b.clock) && (!d.can || d.can(b)) && (d.spam || !(h[0] === k && h[1] === k));
  const L = Object.entries(b.cfg.atk).filter(ok); if (!L.length) return null;
  let r = rand(0, L.reduce((s, [, d]) => s + (d.w || 1), 0)); for (const [k, d] of L) if ((r -= d.w || 1) <= 0) return k; return L[0][0];
}
// Awakening cutscene (3.4 s): the camera pans to the dormant boss, the ground rumbles, it stirs (awaken frames),
// roars with a shockwave and its name card, the boss music starts and the fight begins. A duo wakes together.
function wake(b) {
  if (b.sidekick && b.lead.state === "sleep") return wake(b.lead);
  b.state = "intro"; b.t = 0; b.step = 0; activeBoss = b; CINE = { b, t: 0 }; P.iframes = 4;
  for (const m of b.mates) if (m.state === "sleep") Object.assign(m, { state: "intro", t: 0, step: 0 });
  if (window.AUDIO) AUDIO.music(null, { fade: .6 }); snd("sand-rumble", { rate: .5, vol: 1.2 });
}
function awaken(b, dt) {
  const lead = CINE && CINE.b === b; b.t += dt; if (lead) { CINE.t = b.t; FX.trauma = Math.max(FX.trauma, b.t < 1.1 ? .18 : 0) }
  if (b.jump) updJump(b, dt);
  if (b.t < 1.6 && Math.random() < .5) part({ x: b.x + rand(-b.r * 1.6, b.r * 1.6), y: b.y + rand(-6, 6), vx: rand(-20, 20), vy: -rand(30, 90), life: .7, size: pick([4, 6]), col: pick([b.col, "#6d5466", b.col2]) });
  if (b.t > 1.1 && b.step === 0) { b.step = 1; if (!b.cfg.noHop) bjump(b, b.x, b.y, .45, 40, null, true); snd("boss-slam", { rate: .55 }); shake(.4); burst(b.x, b.y, 18, [b.col, "#6d5466"], 200, .5, 6, 200) }
  if (b.t > 1.8 && b.step === 1) {
    b.step = 2; snd("boss-roar", { rate: b.roar || .8, vol: 1.5, vary: 0 }); if (lead) { snd("boss-slam", { rate: .4, vol: 1.2 }); snd("sand-rumble", { rate: .7, vol: 1 }) }
    shake(1); if (!lowFx()) flash(.35, b.col2); FX.zoom = .14; hitstop(.08);
    ring(b.x, b.y - b.h * .4, 20, 300, "#ffffff", .7, 8); bq(b, .14, () => ring(b.x, b.y - b.h * .4, 20, 380, b.col2, .7, 6)); bq(b, .28, () => ring(b.x, b.y - b.h * .4, 20, 460, b.col2, .7, 4));
    burst(b.x, b.y - b.h * .5, 40, [b.col, b.col2, "#ffffff"], 420, .8, 6);
    if (lead) { const a = Math.atan2(P.y - b.y, P.x - b.x); moveEnt(P, Math.cos(a) * 40, Math.sin(a) * 40); if (window.UI) UI.bossCard(b) }
  }
  if (b.t > 2.2 && b.step === 2) { b.step = 3; if (lead) bossMusic(b) }
  if (b.t > 3.4) { b.state = "fight"; if (lead) CINE = null; P.iframes = .6; b.cd = .8 } // 0.8 s grace before the first move
}

// The "seiya" account only (js/ui.js Hero tab): teleport to a spot near a guardian's home without touching the fight.
function bossTeleport(id) {
  const b = BOSSES.find(x => x.id === id); if (!b || mode !== "game" || CINE) return;
  for (let r = 320; r < 700; r += 40) for (let q = 0; q < 6.28; q += .5) { const x = b.hx + Math.cos(q) * r, y = b.hy + Math.sin(q) * r * .7; if (walkable(x, y)) { freeHero(); P.x = x; P.y = y; P.z = 0; CAM.x = x; CAM.y = y; if (!lowFx()) flash(.3, "#ffffff"); snd("boss-teleport"); return } }
}

/* ---------- Drawing ---------- */
// Which sequence and frame the boss shows now.
function bossPose(b) {
  const c = b.cfg, ms = n => (c.ms && c.ms[n]) || 200, loop = (n, k) => [n, Math.floor(b.anim * 1000 / ms(n) * (k || 1)) % bCount(b.id, n)];
  if (b.state === "gone") return ["remains", 0];
  if (b.state === "dying") { const n = bCount(b.id, "death"); return ["death", Math.min(n - 1, Math.floor((DIE - b.t) / (DIE / n)))] }
  if (b.state === "sleep") return loop("dormant");
  if (b.state === "intro") return b.t < 1.1 ? loop("dormant", 3) : b.t < 1.8 ? ["awaken", Math.floor((b.t - 1.1) / .7 * 3)] : ["roar", 0];
  if (b.mode === "phase") return b.enraged && c.enrageSeq ? [c.enrageSeq, Math.min(5, Math.floor(b.modeT / .25))] : b.modeT < .5 ? ["phase", 0] : b.modeT < 1 ? ["phase", 1] : ["roar", 0];
  if (b.mode === "stagger" || b.stagger > 0) return ["stagger", Math.floor(b.anim / .22) % 2];
  if (b.act) return [b.act.seq, curFrame(b)];
  if (c.pose && !(b.moving && c.moveSeq && c.moveSeq(b))) { const r = c.pose(b); if (r) return r } // e.g. the Forgemaster's stance for the weapon it holds
  const enr = b.enraged ? 1.6 : 1, E = b.enraged && BATL[b.id] && BATL[b.id].j.seq["e-idle"]; // enraged bosses idle faster, in their enraged art when it exists
  return b.moving ? loop((c.moveSeq && c.moveSeq(b)) || (E && !c.noEMove ? "e-move" : "move"), enr) : loop(E ? "e-idle" : "idle", enr);
}
function drawBoss(b) {
  if (b.hide || b.clone && b.state === "gone" || (b.state === "sleep" || b.state === "gone") && dist(b.x, b.y, CAM.x, CAM.y) > 1400) return; // a clone that is not out leaves no remains
  const c = b.cfg, a = b.act, [seq, i] = bossPose(b), s = bScale(b, seq), lift = bLift(b), y = b.y - lift;
  if (b.state !== "gone") shadow(b.x, b.y, b.r * (1 - Math.min(.5, b.z / 300)), .3);
  if (a && a.lane && a.lx !== undefined && !a.hit && a.stages[a.si].ev === "strike") tgShape({ shape: "line", x: a.lx, y: a.ly - 10, ang: a.ang, len: a.lane, w: (b.r + 16) * 2 }, 1, false); // the lane stays on the ground while the charge runs
  if (a && a.stages[a.si].tell) { // the move's danger zone fills up over its tell (js/worldboss.js)
    const k = a.tellTot ? a.tellEl / a.tellTot : 1, hot = tellEnd(a, a.si) && a.stages[a.si].d / a.spd * a.tellK - a.st < .08;
    if (a.def.hit) { const p = bFront(b, a.seq, 2, .8), r = a.def.hit.r; tgShape({ x: p.x - b.face * r * .35, y: a.def.hit.ground ? b.y : b.y - 6, r }, k, hot) }
    if (a.lane && a.ang !== undefined) tgShape({ shape: "line", x: b.x, y: b.y - 10, ang: a.ang, len: a.lane, w: (b.r + 16) * 2 }, k, hot); /* width = the contact circle (runStep) swept along the run */
    if (a.arc) tgShape({ shape: "cone", x: b.x, y: b.y, ang: b.face > 0 ? 0 : Math.PI, half: Math.PI / 2 * (a.arcK || 1), r: a.arc }, k, hot);
    if (a.cone) { const m = bFront(b, a.seq, 2, .95); tgShape({ shape: "cone", x: m.x, y: m.y + 40, ang: (a.a0 + a.a1) / 2, half: Math.abs(a.a1 - a.a0) / 2 + .22, r: 260 }, k, hot); cx.strokeStyle = "rgba(255,255,255,.8)"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(m.x, m.y + 40); cx.lineTo(m.x + Math.cos(a.a0) * 260, m.y + 40 + Math.sin(a.a0) * 156); cx.stroke() } // the white edge: where the sweep starts
  }
  const sleeping = b.state === "sleep" || (b.state === "intro" && b.t < 1.1), white = b.flash > 0 || b.tellFlash > 0;
  const sq = b.state === "intro" && b.t < 1.1 ? Math.sin(T * 40) * .02 : 0;
  if (sleeping) { cx.save(); cx.filter = "brightness(.75) saturate(.8)" }
  const cracked = b.crackT > 0 && !c.v2 /* v2 art shows the cooled core itself */, o = { sq, rot: b.rot, filter: c.filter, tint: white ? "#ffffff" : cracked ? "#ffb040" : b.state === "fight" && b.enraged && !(BATL[b.id] && BATL[b.id].j.seq["e-idle"]) ? "#ff3a3a" : null /* enraged art carries its own look */, tintA: white ? .85 : cracked ? .3 + .15 * Math.sin(T * 12) : .24 + .12 * Math.sin(T * 10) };
  if (!drawBFrame(b.id, seq, i, b.x, y, s, b.face, o)) drawSpr(b.id, sleeping ? "idle" : "move", b.anim, b.x, y, b.face < 0, { white }); // atlas still loading: old placeholder sprite
  if (sleeping) cx.restore();
  if (b.state === "gone") return;
  if (b.stagger > 0) for (let k = 0; k < 4; k++) { const q = T * 5 + k * 1.57; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(b.x + Math.cos(q) * 30 - 3), Math.round(y - b.h - 10 + Math.sin(q) * 8), 6, 6) }
  if (sleeping && Math.floor(T * 2) % 2) { cx.font = "bold 18px 'Pixelify Sans',monospace"; cx.fillStyle = "#ffffff"; cx.textAlign = "center"; cx.fillText("z z", b.x + 40, y - b.h * .8) }
  drawGlint(b, y);
  if (b.emp && b.state !== "gone") { cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(b.x, y - b.h * .45, b.r * 2.2 + Math.sin(T * 4) * 6, "rgba(255,200,80,.16)"); cx.restore() } // empowered: a gold aura
  if (DEV && DEV.box) drawBossBoxes(b, seq, i);
}
function drawBossBoxes(b, seq, i) { // dev: collision body (green), hurt circle (yellow), live melee hitbox (red), anchor and front point
  cx.lineWidth = 2; cx.strokeStyle = "#5aff8a"; cx.strokeRect(b.x - b.hw, b.y - b.hh, b.hw * 2, b.hh);
  cx.strokeStyle = "#ffe27a"; cx.beginPath(); cx.arc(b.x, b.y - b.h / 2, b.r, 0, 6.283); cx.stroke();
  if (b.act && b.act.box) { const h = b.act.box; cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(h.x, h.y, h.r, 0, 6.283); cx.stroke() }
  const p = bFront(b, seq, i); cx.fillStyle = "#ff4aff"; cx.fillRect(p.x - 3, p.y - 3, 6, 6);
  cx.fillStyle = "#5aff8a"; cx.fillRect(b.x - 6, b.y - 1, 12, 2); cx.fillRect(b.x - 1, b.y - 6, 2, 12);
  cx.font = "12px monospace"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText(`${b.act ? b.act.k + " " : ""}${seq} ${i}${b.act ? " st" + b.act.si : ""} ph${b.phase} ${Math.ceil(b.hp)}/${b.mhp} poise ${Math.round(b.poise)}${b.inv ? " INV" : ""}`, b.x, b.y + 22);
  for (const p of PROJ) if (p.from === b) { cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.stroke() }
}

/* ---------- Dev tools: ?dev (selector, hitboxes, god mode) and ?bosslab (animation viewer) ---------- */
const DEV = /[?&](dev|bosslab)\b/.test(location.search) ? { box: true, god: false, lab: /bosslab/.test(location.search), li: 0, si: 0, flip: 1 } : null;
const BOSSDEV = { // also handy from the console
  go(id) { let b = BOSSES.find(x => x.id === id); if (!b || mode !== "game") return; if (b.sidekick) b = b.lead; if (me.bossT) delete me.bossT[b.id];
    for (const x of b.team) { delete me.bosses[x.id]; clearBossStuff(x); resetBoss(x) } activeBoss = null; CINE = null; freeHero();
    for (let r = 300; r < 700; r += 40) for (let q = 0; q < 6.28; q += .5) { const x = b.hx + Math.cos(q) * r, y = b.hy + Math.sin(q) * r * .7; if (walkable(x, y)) { P.x = x; P.y = y; CAM.x = x; CAM.y = y; return b } } },
  atk(k, id) { const b = id ? BOSSES.find(x => x.id === id) : activeBoss; if (b && b.state === "fight" && b.cfg.atk[k]) { if (b.act) endAct(b, true); b.stagger = 0; b.mode = "idle"; startAct(b, k) } },
  phase() { const b = activeBoss; if (b && b.state === "fight") { const t = b.cfg.phases[b.phase - 1] ?? (b.enraged ? 0 : 1 / 3); if (t) b.lastHp = b.hp = Math.min(b.hp, b.mhp * t - 1) } }, // next phase, then the enrage
  kill() { const b = activeBoss; if (b && b.state === "fight") { b.hp = 1; b.inv = false; b.lastHp = 1; if (b.immune({ peek: 1 })) { b.hp = 0; killFoe(b) } else dealDmg(b, 99, { stop: 0 }) } }
};
if (DEV) {
  const p = document.createElement("div"); p.id = "bossdev";
  p.style.cssText = "position:fixed;right:6px;top:6px;z-index:50;background:rgba(20,14,36,.85);color:#fff;font:12px monospace;padding:6px;border-radius:6px;max-width:250px";
  p.innerHTML = "<b>Boss dev</b><br>" + BOSSES.filter(b => !b.sidekick).map(b => `<button data-go="${b.id}">${b.n}</button>`).join("") + `<br><button data-k="box">hitboxes</button><button data-k="god">god</button><button data-k="lab">lab</button><button data-k="phase">phase+</button><button data-k="kill">kill</button><div id="bossdevAtk"></div>`;
  p.addEventListener("click", e => { const t = e.target; if (t.dataset.go) { BOSSDEV.go(t.dataset.go); t.blur() } const k = t.dataset.k; if (k === "box" || k === "god" || k === "lab") DEV[k] = !DEV[k]; if (k === "phase") BOSSDEV.phase(); if (k === "kill") BOSSDEV.kill(); if (t.dataset.a) BOSSDEV.atk(t.dataset.a); t.blur() });
  document.body.appendChild(p);
  const hide = document.createElement("style"); hide.textContent = "#title{display:none!important}"; // the lab covers the whole canvas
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
  const seqs = Object.entries(A.j.seq), cell = 92, left = 12, k = .32; let row = 0;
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
  const atk = Object.values(c.atk).find(d => (d.seq || "") === name) || c.atk[name.replace(/^atk-/, "")];
  if (atk && atk.hit) { const hx = px + DEV.flip * (f[6] * s * .8 - atk.hit.r * .35 * z), hy = atk.hit.ground ? py - 10 * z : py + f[7] * s; cx.strokeStyle = "#ff4a4a"; cx.beginPath(); cx.arc(hx, hy, atk.hit.r * z, 0, 6.283); cx.stroke() }
  cx.fillStyle = "#fff"; cx.fillText(`${name}  frame ${i}/${n - 1}  rect ${f.slice(0, 4).join(",")}  off ${f[4]},${f[5]}  front ${f[6]},${f[7]}`, px - 290, py + 110);
}
