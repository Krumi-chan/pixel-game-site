/* Eternal Realms: the four newer guardians. They run on the shared boss controller in js/bosses.js, which is loaded after
   this file and merges NB into its tables (BFILE, BALIAS, BCFG). Each keeps its fight state in b.nb (cleared with the boss).
     Forgemaster  (Ashfall terrace, danger 3):   FORGES WEAPONS
     Storm Stag   (Meadows terrace, danger 2):   THUNDER MARKS
     Sand Pharaoh (Dunes summit, danger 4):      LIVING COFFINS
     2011 Keys    (Frostpeak summit, danger 5):  KEY SWARM
   Art: assets/sprites/bosses/{forgemaster,storm-stag,sand-pharaoh,keys-2011}, cut by tools/bosses/build.py.
   Uses js/engine.js, js/game.js, js/foes.js (EDEF, steer) and, at run time, the helpers in js/bosses.js. */
const NB = {
  file: { forge: "forgemaster", stag: "storm-stag", pharaoh: "sand-pharaoh", keys: "keys-2011" },
  // keys-attacks.png is not painted yet: its moves borrow body rows until it is (then delete these).
  alias: { keys: { "atk-volley": "cast", "atk-stab": "cast", "atk-lock": "cast" } },
  cfg: {}
};
const nbs = (b, init) => b.nb || (b.nb = init()); // per-fight state, made on first use
const tgtOf = b => b.tgtP && !b.tgtP.gone ? b.tgtP : P; // whom b is after (BT is only right while its own update runs)
// Draws an effect frame scaled to a width in world px.
function fitFx(id, seq, i, x, y, w, o) { const f = bFrame(id, seq, i); return f ? drawBFrame(id, seq, i, x, y, w / (f[2] * bK(id)), 1, o) : false }
const segDist = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, k = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); return dist(px, py, x0 + dx * k, y0 + dy * k) };

/* ---------- Forgemaster: FORGES WEAPONS ----------
   Fights with a hammer, then a spear, then a greatsword, each with two moves of its own. About every 25 s it walks back to
   its anvil and forges the next weapon (2.6 s). Hit the anvil 3 times while it forges and it breaks: the Forgemaster fights
   barehanded (weak and slow) until its next phase, when the anvil is whole again.
   Enraged: FUSED WEAPON. One weapon with a blade, a hammer head and a spear tip; every move can chain straight into another
   weapon's move, and the anvil can no longer be broken. */
const FW = ["hammer", "spear", "sword"], FWN = { hammer: "HAMMER!", spear: "SPEAR!", sword: "GREATSWORD!", bare: "BAREHANDED!", fused: "FUSED BLADE!" };
const fwOk = w => b => { const x = b.nb && b.nb.wpn; return x === w || (x === "fused" && w !== "bare") };
const fNext = b => b.nb && b.nb.wpn === "fused" && Math.random() < .6 ? pick(["slam", "lunge", "cleave", "rising", "toss", "vault"].filter(k => k !== b.hist[0])) : null;
const forgeSt = b => nbs(b, () => ({ wpn: "hammer", forgeT: 18, broke: false, anvil: null, ax: 0, ay: 0, wreck: null }));
EDEF.anvil = { n: "Anvil", hp: 3, atk: 0, sp: 0, r: 30, h: 56, gold: 0, ai: "anvil", col: "#5a5a6a", col2: "#ff9a3a", parry: false, think: e => { e.x = e.ax; e.y = e.ay; e.kx = e.ky = 0 }, draw: drawAnvil };
function forgeTick(b, dt) {
  const n = forgeSt(b);
  if (!n.ax) { const q = walkable(b.hx - 120, b.hy) ? { x: b.hx - 120, y: b.hy } : spotNear(b.hx, b.hy, 90, 170) || { x: b.hx, y: b.hy + 70 }; n.ax = q.x; n.ay = q.y }
  if (!n.broke && (!n.anvil || n.anvil.dead || !FOES.includes(n.anvil))) { const e = bspawn(b, "anvil", n.ax, n.ay, 1); if (e) { n.anvil = e; Object.assign(e, { ax: n.ax, ay: n.ay, dmgMul: () => 0, onDie: () => anvilBreak(b) }) } } // every hit takes 1 of its 3 HP
  const forging = b.act && b.act.k === "forge" && b.act.si === 1;
  if (n.anvil) n.anvil.inv = !forging || b.enraged;
  if (!b.enraged && !b.follow && !n.broke && b.mode === "idle" && !b.act && !(b.stagger > 0) && (n.forgeT -= dt) <= 0) { n.forgeT = 25; startAct(b, "forge") }
}
function anvilBreak(b) {
  const n = b.nb; n.broke = true; n.wpn = "bare"; n.wreck = { x: n.ax, y: n.ay };
  popText(n.ax, n.ay - 90, "ANVIL BROKEN!", "#ffe27a", true); snd("boss-slam", { rate: 1.6 }); shake(.45); burst(n.ax, n.ay - 24, 22, ["#5a5a6a", "#ff9a3a", "#ffffff"], 260, .5, 6);
  if (b.act && b.act.k === "forge") endAct(b, true); b.stagger = 2; popText(b.x, b.y - b.h - 30, FWN.bare, "#ffb86a", true);
}
function walkAnvil(b, a, dt) {
  const n = b.nb, tx = n.ax + 80, ty = n.ay, d = dist(b.x, b.y, tx, ty); b.face = -1;
  if (d < 24 || a.st > 5) { b.x = tx; b.y = ty; return jumpStage(b, a, 1) }
  const g = Math.atan2(ty - b.y, tx - b.x), s = Math.min(d, 280 * dt); moveEnt(b, Math.cos(g) * s, Math.sin(g) * s);
}
function forgeHammer(b, a, dt) {
  const n = b.nb; b.face = -1;
  if ((a.hm = (a.hm ?? .25) - dt) <= 0) { a.hm = .52; bfx(b, "fx-sparks", n.ax, n.ay - 44, { ms: 50 }); snd("boss-slam", { rate: 2.4, vol: .25 }); sparks(n.ax, n.ay - 40, 8, ["#ffd27a", "#ff9a3a", "#ffffff"], 260) }
}
function drawAnvil(e) {
  const b = e.minion, forging = b && b.act && b.act.k === "forge" && b.act.si === 1, i = e.dead ? 5 : e.flash > 0 ? 2 : e.hp <= 1 ? 4 : e.hp <= 2 ? 3 : forging ? 1 : 0;
  if (e.dead && e.deadT <= 0) return; shadow(e.x, e.y, 30, .3);
  if (!drawBFrame("forge", "pr-anvil", i, e.x, e.y, BCFG.forge.scale * seqK("forge", "pr-anvil") * .8, 1)) { cx.fillStyle = forging ? "#ff9a3a" : "#4a4a5a"; cx.fillRect(e.x - 26, e.y - 36, 52, 20); cx.fillRect(e.x - 12, e.y - 18, 24, 18) }
  if (forging && !e.inv) { cx.strokeStyle = `rgba(255,226,122,${.5 + .4 * Math.sin(T * 12)})`; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(e.x, e.y, 42, 24, 0, 0, 6.283); cx.stroke() } // hit me now
}
const waveTg = (b, a, lines, more) => { const p = groundFront(b, a), q = aimAt(a, () => angTo(p.x, p.y)); return lines.map(o => ({ shape: "line", x: p.x, y: p.y, ang: q + o, len: 600, w: 40, more })) };
const forgeWave = (b, a, lines) => { const p = groundFront(b, a), q = aimAt(a, () => angTo(p.x, p.y)); snd("fire-breath", { rate: 1.2 }); for (const o of lines) bline(b, p.x, p.y, q + o, "fx-firewave", { sp: 380, len: 90, life: 1.6, dmg: b.atk * .9, cols: ["#ffb86a", "#ff5a2a"], bfx: { id: b.id, seq: "fx-firewave", s: bScale(b, "fx-firewave"), ms: 80 } }) };
NB.cfg.forge = {
  scale: 2, r: 50, h: 150, /* true-pixel art (tools/bosses/grid-forge.json, fx: grid-forge-fx.json) */ wcol: "rgba(255,160,80,.9)", hw: 34, hh: 14, spd: 74, phases: [.66, .33], pace: 1.15, idle: [1.1, .95, .8], poise: .14,
  ms: { dormant: 700, idle: 210, move: 150 }, enrageSeq: "atk-fuse", noEMove: 1, // its enraged move row is a strike, not a walk
  always: (b, dt) => forgeTick(b, dt),
  moveSeq: b => { const w = b.nb && b.nb.wpn; return w === "spear" || w === "sword" || w === "bare" ? "move-" + w : null }, // walk with the weapon in hand (forge-attacks-3.png)
  pose: b => { const w = b.nb && b.nb.wpn; return w === "spear" ? ["atk-lunge", 0] : w === "sword" ? ["atk-rising", 0] : w === "bare" ? ["atk-bare", 5] : null }, // stance for the weapon in hand
  ground: b => { const w = b.nb && b.nb.wreck; if (w && !drawBFrame("forge", "pr-anvil", 5, w.x, w.y, BCFG.forge.scale * seqK("forge", "pr-anvil") * .8, 1)) { cx.fillStyle = "#3a3a46"; cx.fillRect(w.x - 24, w.y - 10, 48, 10) } },
  onPhase: b => { const n = forgeSt(b); n.broke = false; n.wreck = null; if (n.wpn === "bare") { n.wpn = "hammer"; popText(b.x, b.y - b.h - 30, FWN.hammer, "#ffb86a", true) } }, // a new phase mends the anvil
  onEnrage: b => { forgeSt(b).wpn = "fused"; popText(b.x, b.y - b.h - 50, FWN.fused, "#ffb86a", true) },
  atk: {
    // Forge: never picked; forgeTick starts it every 25 s. Walk to the anvil, forge (the anvil can be hit), new weapon.
    forge: { seq: "atk-forge", rng: [0, 0], w: 0, can: () => false, stages: (b, a) => [{ seq: "move", f: [0, 1, 2], cyc: .15, d: 9, ev: "toAnvil", tick: walkAnvil }, { seq: "atk-forge", f: [0, 1, 2, 3, 4, 5], cyc: .13, d: 2.6 * a.spd, ev: "forgeGo", tick: forgeHammer }, { seq: "atk-forge", f: 5, d: .5, rec: 1, ev: "forged" }],
      toAnvil: b => popText(b.x, b.y - b.h - 20, "TO THE ANVIL!", "#ffb86a", true),
      forgeGo: b => { popText(b.nb.ax, b.nb.ay - 90, "HIT THE ANVIL!", "#ffe27a", true); snd("boss-tell") },
      forged: b => { const n = b.nb; if (n.broke) return; n.wpn = FW[(FW.indexOf(n.wpn) + 1) % 3]; popText(b.x, b.y - b.h - 30, FWN[n.wpn], "#ffb86a", true); snd("charged-slash", { rate: .8 }); burst(b.x, b.y - b.h * .5, 18, ["#ffd27a", "#ff9a3a", "#ffffff"], 260, .5, 5) } },
    // Hammer: slam (shock ring) and toss (flies out and comes back).
    slam: { seq: "atk-slam", t: [.45, .35, .15, .2, .9], rng: [0, 190], cd: 2.5, w: 3, can: fwOk("hammer"), next: fNext, tell: (b, a) => { const p = groundFront(b, a); tele(b, a, p.x, p.y, 72) },
      strike: (b, a) => { const p = groundFront(b, a); shake(.45); snd("boss-slam"); areaHit(b, p.x, p.y, 72, 1.2); bfx(b, "fx-sparks", p.x, p.y - 20, { ms: 50 }); bwave(b, p.x, p.y, "fx-ring", { sp: 300 }); if (b.phase > 2) bq(b, .25, () => bwave(b, p.x, p.y, "fx-ring", { sp: 240 })) } },
    toss: { seq: "atk-toss", t: [.4, .35, .15, .15, .9], rng: [140, 650], cd: 3.5, w: 2, can: fwOk("hammer"), next: fNext,
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7), sp = clamp(dist(s.x, s.y, BT.x, BT.y - 24) / .5, 360, 1000); return { shape: "line", x: s.x, y: s.y + 24, ang: aimAt(a, () => leadAng(s.x, s.y, sp, .5)), len: sp * .5 + 40, w: 44 } },
      strike: (b, a) => {
      const s = bFront(b, a.seq, 2, .7), sp = clamp(dist(s.x, s.y, BT.x, BT.y - 24) / .5, 360, 1000); snd("swing-heavy", { rate: .7 });
      const p = bshot(b, "fx-hammer", s.x, s.y, aimAt(a, () => leadAng(s.x, s.y, sp)), sp, { force: 1, r: 18, dmg: b.atk * 1.1, life: 1.4, bfx: { rot: "spin" } });
      if (p) bq(b, .5, () => { p.tgt = { x: b.x, y: b.y + 24 }; p.home = 9; p.homeT = 9 }) } }, // boomerang: it turns back to the Forgemaster
    // Spear: three thrusts that step forward, and a vault that stabs down where you are going.
    lunge: { seq: "atk-lunge", rng: [0, 260], cd: 3, w: 3, can: fwOk("spear"), next: fNext, hit: { r: 56, dmg: .9 },
      stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "lungeAim" }, { f: 2, d: .13, live: 1, ev: "thrust" }, { f: 3, d: .13, live: 1, ev: "thrust" }, { f: 4, d: .13, live: 1, ev: "thrust" }, { f: 5, d: 1.0, rec: 1 }],
      lungeAim: (b, a) => aimLane(b, a, 200, ahead(.2, .5)), thrust: (b, a) => { a.hit = 0; moveEnt(b, Math.cos(a.ang) * 48, Math.sin(a.ang) * 48); snd("swing", { rate: 1.2 }) } },
    vault: { seq: "atk-vault", rng: [160, 600], cd: 5, w: 2, can: fwOk("spear"), next: fNext,
      stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "vaultAim" }, { f: 2, d: .1, ev: "strike" }, { f: 3, d: .15 }, { f: [4, 5], d: 1.0, rec: 1 }],
      vaultAim: (b, a) => { const q = ahead(.5, rand(.4, 1), 20), ok = walkable(q.x, q.y); a.tx = ok ? q.x : BT.x; a.ty = ok ? q.y : BT.y },
      strike: (b, a) => { snd("jump", { rate: .6 }); bjump(b, a.tx, a.ty, .6, 160, () => { shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, 80, 1.3); bwave(b, b.x, b.y, "fx-ring", { sp: 260, life: .8 }); bfx(b, "fx-sparks", b.x, b.y - 20, { ms: 50 }) }) } },
    // Greatsword: a wide 200 degree cleave, and a rising slash that sends a fire wave.
    cleave: { seq: "atk-cleave", t: [.45, .35, .12, .15, 1.0], rng: [0, 200], cd: 2.5, w: 3, can: fwOk("sword"), next: fNext, tell: (b, a) => { a.arc = 175 },
      strike: b => { snd("swing-heavy", { rate: .7 }); shake(.35); arcHit(b, 175, Math.PI * .56, 1.3) } },
    rising: { seq: "atk-rising", t: [.4, .35, .15, .15, .9], rng: [100, 650], cd: 3, w: 3, can: fwOk("sword"), next: fNext, tg: (b, a) => waveTg(b, a, nPh(b, [[0], [-.3, 0, .3], [-.3, 0, .3]]), .1), strike: (b, a) => forgeWave(b, a, nPh(b, [[0], [-.3, 0, .3], [-.3, 0, .3]])) },
    // No weapon (the anvil broke): a slow, weak jab.
    bare: { seq: "atk-bare", t: [.5, .45, .15, .2, 1.4], rng: [0, 150], cd: 1.5, w: 3, can: fwOk("bare"), hit: { r: 50, dmg: .6 }, strike: () => snd("swing", { rate: .7 }) },
    // Fused weapon (enraged): hammer-head smash straight into a spear thrust; a cleave straight into a rising fire wave.
    comboa: { seq: "atk-comboa", rng: [0, 260], cd: 4, w: 3, can: b => b.nb && b.nb.wpn === "fused", next: fNext, hit: { r: 58, dmg: 1.0 },
      stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "smashAim" }, { f: 2, d: .15, ev: "smash" }, { f: 3, d: .25, tell: 1, face: 1, ev: "thrustAim" }, { f: 4, d: .14, live: 1, ev: "thrust" }, { f: 5, d: 1.0, rec: 1 }],
      smashAim: (b, a) => { const p = groundFront(b, a); bmark(b, p.x, p.y, 80, .3 / a.spd * a.tellK) },
      smash: (b, a) => { const p = groundFront(b, a); shake(.5); snd("boss-slam"); areaHit(b, p.x, p.y, 80, 1.2); bwave(b, p.x, p.y, "fx-ring", { sp: 300 }) },
      thrustAim: (b, a) => aimLane(b, a, 200, ahead(.2, .5)), thrust: (b, a) => { a.hit = 0; moveEnt(b, Math.cos(a.ang) * 70, Math.sin(a.ang) * 70); snd("swing", { rate: 1.1 }) } },
    combob: { seq: "atk-combob", rng: [0, 320], cd: 4, w: 3, can: b => b.nb && b.nb.wpn === "fused", next: fNext, tg: (b, a) => waveTg(b, a, [-.3, 0, .3], .75),
      stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "cleaveAim" }, { f: 2, d: .15, ev: "cleaveHit" }, { f: 3, d: .3, tell: 1, face: 1 }, { f: 4, d: .15, ev: "riseWave" }, { f: 5, d: 1.0, rec: 1 }],
      cleaveAim: (b, a) => { a.arc = 175 }, cleaveHit: (b, a) => { a.arc = 0; snd("swing-heavy", { rate: .7 }); arcHit(b, 175, Math.PI * .56, 1.2) },
      riseWave: (b, a) => forgeWave(b, a, [-.3, 0, .3]) }
  }
};

/* ---------- Storm Stag: THUNDER MARKS ----------
   Its hooves and antlers leave glowing marks on the ground (charge trails, stomp rings, leap landings). When it bellows,
   every mark flashes white for 0.6 s, then lightning strikes them all at once: read the floor and stand where no mark is.
   Enraged: SUPERCELL. Rain, a new mark near a player every second, a bellow every 3 s, and the lightning also chains from
   mark to mark, so the lines between them are deadly too. */
const stagSt = b => nbs(b, () => ({ marks: [], bellT: 3, rainT: 1, chain: null }));
function addMark(b, x, y) { const n = stagSt(b); if (!walkable(x, y)) return; n.marks.push({ x, y, t: 0, c: -1 }); const max = b.enraged ? 22 : 14; while (n.marks.length > max) n.marks.shift() }
function stagTick(b, dt) {
  const n = stagSt(b);
  for (let i = n.marks.length - 1; i >= 0; i--) { const m = n.marks[i]; m.t += dt; if (m.c >= 0 && (m.c -= dt) <= 0) { n.marks.splice(i, 1); boltAt(b, m.x, m.y) } }
  if (n.chain && (n.chain.t -= dt) <= 0) n.chain = null;
  if (!b.enraged || b.mode === "phase") return;
  if ((n.rainT -= dt) <= 0) { n.rainT = 1; const f = anyFighter(b), q = spotNear(f.x, f.y, 40, 220); if (q) addMark(b, q.x, q.y) }
  // Supercell gusts: the rain leans for 0.7 s, then the wind shoves you sideways for 1.4 s (into the marks, if you let it).
  if ((n.gustT = (n.gustT ?? 3) - dt) <= 0) { n.gustT = rand(5, 7); n.gust = { ang: pick([0, Math.PI]) + rand(-.35, .35), w: .7, t: 2.1 }; popText(P.x, P.y - 70, Math.cos(n.gust.ang) > 0 ? "GUST >>" : "<< GUST", "#bfe6ff", true); snd("dash", { rate: .4, vol: .6 }) }
  if (n.gust) { const g = n.gust; g.w -= dt; if ((g.t -= dt) <= 0) n.gust = null; else if (g.w <= 0 && !P.dead && P.z <= 0 && P.dash <= 0) moveEnt(P, Math.cos(g.ang) * 120 * dt, Math.sin(g.ang) * 120 * dt) }
  if (!b.follow && !b.act && b.mode === "idle" && (n.bellT -= dt) <= 0) { n.bellT = 3; if (n.marks.length >= 3) { b.nextK = "bellow"; b.cd = Math.min(b.cd, .1) } }
}
function boltAt(b, x, y) { bfx(b, "fx-strike", x, y, { ms: 70, s: 1.6 }); glow(x, y - 30, 60, "rgba(190,230,255,.9)", .2); areaHit(b, x, y, 46, 1) }
function thunderAll(b) {
  const n = stagSt(b), L = n.marks.slice(); snd("boss-roar", { rate: 1.2, vol: .7 }); shake(.4);
  L.forEach((m, i) => { m.c = .6 + i * .015; telegraph(b, { x: m.x, y: m.y, r: 46, t: m.c, snd: i ? 0 : 1, glint: 0 }) });
  bq(b, .6, () => { snd("charged-slash", { rate: .6 }); snd("ice-shatter", { rate: 1.6, vol: .6 }); shake(.6);
    if (b.enraged && L.length > 1) { n.chain = { pts: L.map(m => [m.x, m.y]), t: .35 }; if (!P.dead) for (let i = 1; i < L.length; i++) if (segDist(P.x, P.y, L[i - 1].x, L[i - 1].y, L[i].x, L[i].y) < 18) { hurtPlayer(b.atk * .8, { x: P.x, y: P.y, noJump: 1 }, "unparryable"); break } } });
}
function thunderCross(b) {
  const x0 = BT.x, y0 = BT.y, d = Math.random() < .5 ? 0 : Math.PI / 4, n = stagSt(b); snd("charged-slash", { rate: 1.4, vol: .5 });
  const pts = [[x0, y0]]; for (let k = 0; k < 4; k++) for (const r of [90, 180]) { const q = d + k * Math.PI / 2; pts.push([x0 + Math.cos(q) * r, y0 + Math.sin(q) * r * .75]) }
  pts.forEach(([x, y], i) => { if (!walkable(x, y)) return; n.marks.push({ x, y, t: 0, c: .9 + (i ? .05 : 0) }); telegraph(b, { x, y, r: 46, t: .9 + (i ? .05 : 0), snd: i ? 0 : 1, glint: i ? 0 : 1 }) });
}
function stagRun(b, a, dt) {
  const r = runStep(b, a, dt, 620, 1.1, ["#b8e0ff", "#d8f0c8"]); if (r === "parry") return endAct(b, true);
  if (dist(b.x, b.y, a.lx, a.ly) > 80) { addMark(b, b.x, b.y); a.lx = b.x; a.ly = b.y } // the charge leaves a trail of marks
  if (r === "wall") { shake(.3); jumpStage(b, a, 3) }
}
function stagGround(b) {
  const n = b.nb; if (!n) return;
  for (const m of n.marks) {
    const i = m.c >= 0 ? 3 : m.t < .12 ? 0 : 1 + Math.floor(T * 5) % 2;
    if (!fitFx(b.id, "fx-mark", i, m.x, m.y, 92)) { cx.strokeStyle = m.c >= 0 ? "#ffffff" : "rgba(120,200,255,.85)"; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(m.x, m.y, 40, 24, 0, 0, 6.283); cx.stroke() }
    if (m.c >= 0) { cx.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(T * 40)})`; cx.beginPath(); cx.ellipse(m.x, m.y, 46, 28, 0, 0, 6.283); cx.fill() } // about to strike
  }
  if (n.chain) { cx.save(); cx.strokeStyle = "#e8f6ff"; cx.lineWidth = 4; cx.shadowColor = "#6ac8ff"; cx.shadowBlur = 12; cx.beginPath();
    n.chain.pts.forEach(([x, y], i) => { if (!i) return cx.moveTo(x, y - 6); const [px, py] = n.chain.pts[i - 1]; for (let k = 1; k <= 4; k++) cx.lineTo(lerp(px, x, k / 4) + (k < 4 ? rand(-10, 10) : 0), lerp(py, y, k / 4) - 6 + (k < 4 ? rand(-10, 10) : 0)) });
    cx.stroke(); cx.restore() }
}
function stagOverlay(b, vx, vy, vw, vh) { // the supercell: dark sky and rain
  if (!b.enraged) return; const g = b.nb && b.nb.gust, lean = g ? Math.cos(g.ang) * (g.w > 0 ? 14 : 30) : -6, n = g && g.w <= 0 ? 110 : 70;
  cx.fillStyle = "rgba(30,40,80,.22)"; cx.fillRect(vx, vy, vw, vh); cx.strokeStyle = g ? "rgba(220,240,255,.6)" : "rgba(190,220,255,.45)"; cx.lineWidth = 2; cx.beginPath();
  for (let i = 0; i < n; i++) { const x = vx + ((i * 97 + T * (300 + lean * 30)) % (vw + 100) + vw + 100) % (vw + 100) - 50, y = vy + ((i * 61 + T * 1300 * (1 + i % 3 * .2)) % (vh + 60)) - 30; cx.moveTo(x, y); cx.lineTo(x + lean, y + 22) } // the rain leans with the gust
  cx.stroke();
}
NB.cfg.stag = {
  scale: 2, r: 52, h: 150, /* true-pixel art (tools/bosses/grid-stag.json) */ wcol: "rgba(170,220,255,.9)", hw: 38, hh: 14, spd: 95, phases: [.66, .33], pace: 1.1, idle: [1.3, 1.1, .95], poise: .12,
  ms: { dormant: 700, idle: 200, move: 120 }, enrageSeq: "atk-supercell",
  always: (b, dt) => stagTick(b, dt), ground: stagGround, overlay: stagOverlay,
  onEnrage: () => toastMsg("A supercell breaks over the meadow!"),
  atk: {
    charge: { seq: "atk-charge", eseq: "atk-echarge", rng: [0, 800], cd: 3.5, w: 3, reps: [1, 2, 3], stages: () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .35, tell: 1, face: 1, ev: "aim" }, { f: [2, 3], cyc: .08, d: 1.0, ev: "strike", tick: stagRun }, { f: 1, d: .45, tell: 1, face: 1, ev: "reaim", to: 2 }, { f: 5, d: .9, rec: 1 }], // phase 2-3: two or three charges in a row, each with its own lane
      tell: () => snd("boss-roar", { rate: 1.5, vol: .35 }), aim: (b, a) => { aimLane(b, a, 620); a.lx = b.x; a.ly = b.y }, strike: () => snd("dash", { rate: .7 }) },
    stomp: { seq: "atk-stomp", t: [.4, .35, .15, .15, .85], rng: [0, 230], cd: 3, w: 3, tell: (b, a) => tele(b, a, b.x, b.y, 90),
      strike: b => { shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, 90, 1.1); bImpact(b, b.x, b.y, 1.2, ["#9ad8ff", "#5a6a8a", "#e8f4ff"]); ring(b.x, b.y - 10, 20, 140, "#9ad8ff", .4, 6); bfx(b, "fx-stomp", b.x, b.y, { ms: 60, s: 1.6 }); const k = nPh(b, [6, 7, 8]), q0 = rand(0, 6.283); for (let i = 0; i < k; i++) { const q = q0 + i / k * 6.283; addMark(b, b.x + Math.cos(q) * 140, b.y + Math.sin(q) * 95) } } },
    bellow: { seq: "atk-bellow", eseq: "atk-ebellow", t: [.45, .45, .25, .2, .9], rng: [0, 9999], cd: 5, w: 3, can: b => !!b.nb && b.nb.marks.length >= 3, strike: b => thunderAll(b) }, // the marks flash white for 0.6 s (thunderAll)
    // Thunder cross (phase 2): marks snap into a + or an X on you and strike 0.9 s later; step between the arms.
    cross: { seq: "atk-bellow", eseq: "atk-ebellow", ph: 2, t: [.4, .35, .2, .2, .8], rng: [0, 9999], cd: 6, w: 2, multi: 1, strike: b => thunderCross(b) },
    // Lightning leap (phase 2): onto the mark nearest the hero (or the hero), sparks and four new marks where it lands.
    leap: { seq: "atk-leap", ph: 2, rng: [120, 650], cd: 5, w: 2, stages: () => leapSt(.55),
      hold: (b, a) => { let q = null, bd = 170; for (const m of stagSt(b).marks) { const d = dist(m.x, m.y, BT.x, BT.y); if (d < bd) { bd = d; q = m } } a.tx = q ? q.x : BT.x; a.ty = q ? q.y : BT.y },
      strike: (b, a) => { snd("jump", { rate: .7 }); bjump(b, a.tx, a.ty, .55, 150, () => { shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, 85, 1.2); bfx(b, "fx-strike", b.x, b.y, { ms: 60, s: 1.6 }); for (let i = 0; i < 4; i++) { const q = i * 1.571 + .4; addMark(b, b.x + Math.cos(q) * 100, b.y + Math.sin(q) * 70) } }) } }
  }
};

/* ---------- Sand Pharaoh: LIVING COFFINS ----------
   His three coffins fly around the arena and attack on their own: each one glides over a player, rises and shakes (dodge on
   the shake), then slams down. They also shield you from his sun beam. He curses (each bolt slows you more; three stacks
   is a heavy slow), binds you in linen (mash to break) and, from phase 2, sweeps the arena with a sun beam.
   Enraged: COFFIN GHOSTS. Two coffins burst open and a ghost rises from each, with its own HP, and fights beside him. */
const pharSt = b => nbs(b, () => { const cof = ["a", "b", "c"].map((k, i) => ({ k, i, x: b.x + Math.cos(i * 2.094) * 170, y: b.y + Math.sin(i * 2.094) * 110, z: 40, st: "hover", t: 0, cd: 1.5 + i * 1.2, r: 30, draw: drawCoffin })); b.props = cof.slice(); return { cof, curse: 0, curseT: 0 } });
function slamAt(b, c, f, tell) { const ok = walkable(f.x, f.y); Object.assign(c, { st: "move", t: 0, sx: c.x, sy: c.y, sz: c.z, tx: ok ? f.x : c.x, ty: ok ? f.y : c.y, tell }) }
function coffinTick(b, c, dt) {
  c.t += dt; const sp = b.enraged ? 1.6 : 1 + .2 * (b.phase - 1);
  if (c.st === "hover") { const q = T * .6 + c.i * 2.094, f = 1 - Math.exp(-2 * dt); c.x = lerp(c.x, b.x + Math.cos(q) * 190, f); c.y = lerp(c.y, b.y + Math.sin(q) * 120, f); c.z = lerp(c.z, 40 + Math.sin(T * 2 + c.i) * 8, 1 - Math.exp(-4 * dt));
    if ((c.cd -= dt * sp) <= 0 && b.mode !== "phase") slamAt(b, c, anyFighter(b), .55) }
  else if (c.st === "move") { const k = Math.min(1, c.t / .45); c.x = lerp(c.sx, c.tx, k); c.y = lerp(c.sy, c.ty, k); c.z = lerp(c.sz, 120, k); if (k >= 1) { c.st = "tell"; c.t = 0; bmark(b, c.tx, c.ty, 64, c.tell, null, "rgba(255,90,90,.5)"); snd("boss-tell", { rate: 1.4, vol: .4 }) } }
  else if (c.st === "tell") { c.z = 120; if (c.t >= c.tell) { c.st = "air"; c.t = 0 } }
  else if (c.st === "air") { c.z = Math.max(0, 120 * (1 - c.t / .12)); if (c.t >= .12) { c.st = "lie"; c.t = 0; c.z = 0; shake(.45); snd("boss-slam", { rate: 1.2 }); areaHit(b, c.x, c.y, 64, 1.2); bfx(b, "fx-dust", c.x, c.y - 10, { ms: 60, ground: true, s: .5 }) } }
  else if (c.st === "lie") { if (c.t >= .9) { c.st = "rise"; c.t = 0 } }
  else if (c.st === "rise") { c.z = 40 * c.t / .4; if (c.t >= .4) { c.st = "hover"; c.t = 0; c.cd = rand(2.6, 4) } }
}
function drawCoffin(b, c) {
  if (c.gone) return; const fr = c.st === "lie" ? (c.t < .12 ? 3 : 4) : c.st === "rise" ? 5 : c.st === "tell" || c.st === "air" ? 1 : 0, sh = c.st === "tell" ? rand(-3, 3) : 0;
  shadow(c.x, c.y, 30 * (1 - Math.min(.5, c.z / 300)), .3);
  if (!drawBFrame("pharaoh", "cof-" + c.k, fr, c.x + sh, c.y - c.z, BCFG.pharaoh.scale * seqK("pharaoh", "cof-" + c.k) * .8, 1, { tint: c.st === "tell" && Math.floor(T * 12) % 2 ? "#ffffff" : null, tintA: .5 })) { cx.fillStyle = ["#d8a83a", "#4a3a3a", "#3a8a7a"][c.i]; cx.fillRect(c.x - 20 + sh, c.y - c.z - 70, 40, 70) }
}
function curseHero(b) { const n = b.nb; n.curse = Math.min(3, n.curse + 1); n.curseT = 4; popText(P.x, P.y - 90, n.curse >= 3 ? "HEAVY CURSE!" : "CURSED x" + n.curse, "#c58bff", true); snd("magic-cast", { rate: .6, vol: .6 }) }
function bindHero(b) {
  if (P.pin || P.dead) return; popText(P.x, P.y - 90, "BOUND!", "#f2e6c8", true);
  pinHero(b, { dur: 1.4, need: 6, done: () => { holdHit(b, 1.1); tossHero(angP(b.x, b.y), 90, 200) } });
  bfx(b, "fx-binding", P.x, P.y - 30, { loop: 1, life: 1.4, ms: 90, s: .5, frame: e => P.pin ? Math.floor(e.t * 10) % 4 : 4 + Math.min(1, Math.floor(e.t * 10) % 2), follow: e => { e.x = P.x; e.y = P.y - 30; if (!P.pin && !e.rel) { e.rel = 1; e.life = e.t + .2 } } });
}
function hourglass(b) {
  const x = BT.x, y = BT.y, r0 = 95, r1 = 240; snd("sand-rumble", { rate: 1.2 });
  telegraph(b, { x, y, r: r0, t: .8 });
  bq(b, .8, () => { shake(.35); snd("boss-slam", { rate: 1.3, vol: .6 }); areaHit(b, x, y, r0, 1); bfx(b, "fx-pillar", x, y, { ms: 80, s: 2 }); burst(x, y - 10, 18, ["#f1d3a0", "#d9b07a", "#ffffff"], 240, .5, 6);
    telegraph(b, { shape: "ring", x, y, r0, r: r1, t: .9, snd: 0 }) });
  bq(b, 1.7, () => { shake(.4); snd("boss-slam", { rate: 1.1, vol: .6 }); const d = edist(x, y, P.x, P.y); if (!P.dead && P.z < 30 && d > r0 - 8 && d < r1 + 8) hurtPlayer(b.atk, { x, y, noJump: 1 }, "area");
    for (let i = 0; i < 24; i++) { const q = i / 24 * 6.283, rr = rand(r0, r1); burst(x + Math.cos(q) * rr, y + Math.sin(q) * rr * .6 - 10, 2, ["#f1d3a0", "#d9b07a"], 160, .4, 5) } });
}
// Sun beam: hurts along a ray from the Pharaoh, unless a coffin stands between.
const beamBlocked = (b, x, y) => b.nb.cof.some(c => !c.gone && c.z < 60 && dist(b.x, b.y, c.x, c.y) < dist(b.x, b.y, x, y) && segDist(c.x, c.y, b.x, b.y, x, y) < 32);
function sunTick(b, a, dt) {
  const k = clamp(a.st / (2.2 / a.spd), 0, 1); a.ang = lerp(a.a0, a.a1, k); a.on = 1;
  if ((a.tk = (a.tk || 0) - dt) <= 0 && !P.dead) { const d = dist(b.x, b.y, P.x, P.y), g = Math.atan2(P.y - b.y, P.x - b.x);
    if (d < 820 && Math.cos(angDiff(g, a.ang)) > 0 && Math.abs(Math.sin(angDiff(g, a.ang))) * d < 24 && !beamBlocked(b, P.x, P.y)) { a.tk = .35; hurtPlayer(b.atk * .8, { x: P.x, y: P.y, noJump: 1 }, "unparryable") } }
}
function pharOverlay(b) {
  const a = b.act; if (!a || a.k !== "sun" || a.a0 === undefined) return; const ox = b.x, oy = b.y - 20;
  if (!a.on) { cx.strokeStyle = "rgba(255,220,120,.7)"; cx.lineWidth = 3; cx.setLineDash([12, 10]); cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ox + Math.cos(a.a0) * 820, oy + Math.sin(a.a0) * 820); cx.stroke(); cx.setLineDash([]); return } // where the sweep starts
  if (a.si !== 2) return; let L = 820; for (const c of b.nb.cof) if (!c.gone && c.z < 60) { const d = dist(ox, oy, c.x, c.y); if (d < L && segDist(c.x, c.y, ox, oy, ox + Math.cos(a.ang) * d, oy + Math.sin(a.ang) * d) < 32) L = d } // stops at a coffin
  const ex = ox + Math.cos(a.ang) * L, ey = oy + Math.sin(a.ang) * L; cx.save(); cx.lineCap = "round";
  cx.strokeStyle = "rgba(255,200,90,.45)"; cx.lineWidth = 46; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ex, ey); cx.stroke();
  cx.strokeStyle = "rgba(255,236,170,.9)"; cx.lineWidth = 20; cx.stroke(); cx.strokeStyle = "#ffffff"; cx.lineWidth = 6; cx.stroke(); cx.restore();
  if (Math.random() < .5) part({ x: ex + rand(-10, 10), y: ey + rand(-10, 10), vy: -rand(40, 90), life: .4, size: 5, col: pick(["#ffd27a", "#ffffff"]), add: 1 });
}
EDEF.pghost = { n: "Coffin Ghost", hp: 200, atk: 18, sp: 120, r: 20, h: 90, gold: 30, ai: "pghost", float: 1, col: "#9aa8c8", col2: "#5ee0d0", parry: true, think: ghostThink, draw: drawGhost };
function ghostThink(e, dt) {
  const b = e.minion; e.gt += dt; const t = b ? tgtOf(b) : P; // chases whom its Pharaoh is after; its hits only test this game's hero
  if (e.gs === "rise") { e.inv = true; if (e.gt > .9) { e.gs = "chase"; e.gt = 0; e.inv = false } return }
  const d = dist(e.x, e.y, t.x, t.y); e.face = t.x < e.x ? -1 : 1;
  if (e.gs === "chase") { e.moving = d > 70; if (e.moving) steer(e, t.x, t.y, e.d.sp, dt);
    if ((e.cd -= dt) <= 0) { if (d < 95) { e.gs = "claw"; e.gt = 0; if (b) telegraph(b, { x: e.x + e.face * 30, y: e.y, r: 70, t: .45, snd: 0, glint: 0 }) } else if (d > 160 && d < 380) { e.gs = "lunge"; e.gt = 0; e.la = Math.atan2(t.y - e.y, t.x - e.x); if (b) telegraph(b, { shape: "line", x: e.x, y: e.y, ang: e.la, len: 560 * .35 + e.r, w: (e.r + 18) * 2, t: .4, snd: 0, glint: 0 }) } } return }
  if (e.gs === "claw") { // 0.45 s tell, double swipe, recovery
    if (e.gt > .45 && !e.hitDone) { e.hitDone = 1; snd("swing", { rate: 1.1, vol: .6 }); slashFx(e.x + e.face * 30, e.y - 50, e.face > 0 ? 0 : Math.PI, 60, 2, "rgba(110,230,215,.9)", .2, 8); if (!P.dead && edist(e.x + e.face * 30, e.y, P.x, P.y) < 70) hurtPlayer(e.atk, e) } // the hit is the telegraphed ellipse
    if (e.gt > 1.05) { e.gs = "chase"; e.gt = 0; e.hitDone = 0; e.cd = rand(.8, 1.4) } return }
  if (e.gs === "lunge") { // 0.4 s hunch, 0.35 s flight, float back
    if (e.gt > .4 && e.gt < .75) { moveEnt(e, Math.cos(e.la) * 560 * dt, Math.sin(e.la) * 560 * dt); if (Math.random() < .6) part({ x: e.x, y: e.y - 50, vx: rand(-20, 20), vy: rand(-20, 20), life: .4, size: 6, col: pick(["#5ee0d0", "#9aa8c8"]), add: 1 });
      if (!e.hitDone && !P.dead && dist(e.x, e.y, P.x, P.y) < e.r + 18) { e.hitDone = 1; hurtPlayer(e.atk * 1.2, e) } }
    if (e.gt > 1.3) { e.gs = "chase"; e.gt = 0; e.hitDone = 0; e.cd = rand(1, 1.6) } }
}
function drawGhost(e) {
  const g = e.gs, t = e.gt, k = e.dead ? Math.max(0, e.deadT / .45) : 1; if (k <= 0) return;
  let seq = "gh-idle", i = Math.floor(e.anim * 6) % 3;
  if (e.dead) { seq = "gh-death"; i = e.deadT > .22 ? 0 : 1 }
  else if (g === "rise") { seq = "gh-rise"; i = Math.min(2, Math.floor(t / .3)) }
  else if (e.flash > 0) { seq = "gh-hurt"; i = 0 }
  else if (g === "claw") { seq = "gh-claw"; i = t < .2 ? 0 : t < .45 ? 1 : t < .55 ? 2 : t < .7 ? 3 : t < .9 ? 4 : 5 }
  else if (g === "lunge") { seq = "gh-lunge"; i = t < .2 ? 0 : t < .4 ? 1 : t < .55 ? 2 : t < .75 ? 3 : t < 1 ? 4 : 5 }
  else if (e.moving) { seq = "gh-move"; i = Math.floor(e.anim * 7) % 3 }
  shadow(e.x, e.y, 18, .2); cx.save(); cx.globalAlpha = .9 * k;
  if (!drawBFrame("pharaoh", seq, i, e.x, e.y - e.z, BCFG.pharaoh.scale * seqK("pharaoh", seq) * .85, e.face, { tint: e.flash > 0 ? "#ffffff" : null, tintA: .7 })) { cx.fillStyle = "#9aa8c8"; cx.beginPath(); cx.ellipse(e.x, e.y - e.z - 40, 18, 34, 0, 0, 6.283); cx.fill() }
  cx.restore();
  if (!e.dead && e.hp < e.mhp) { const w = 44, x = Math.round(e.x - w / 2), y = Math.round(e.y - e.z - 104); cx.fillStyle = "#241a3d"; cx.fillRect(x - 1, y - 1, w + 2, 6); cx.fillStyle = "#c58bff"; cx.fillRect(x, y, Math.max(0, w * e.hp / e.mhp), 4) }
}
NB.cfg.pharaoh = {
  scale: 2, r: 46, h: 150, /* true-pixel art (tools/bosses/grid-pharaoh.json); coffins and ghosts keep their old art (sc .35) */ wcol: "rgba(255,215,140,.9)", hw: 30, hh: 12, spd: 80, phases: [.66, .33], pace: 1.25, idle: [1.0, .85, .75], poise: .14,
  ms: { dormant: 750, idle: 210, move: 150 }, enrageSeq: "atk-awaken",
  always: (b, dt) => { const n = pharSt(b); for (const c of n.cof) if (!c.gone) coffinTick(b, c, dt);
    if (n.curse > 0) { P.mud = Math.min(P.mud, [1, .85, .7, .45][n.curse]); if (Math.random() < .3) part({ x: P.x + rand(-12, 12), y: P.y - rand(10, 50), vy: -40, life: .5, size: 4, col: "#b070ff", add: 1 }); if ((n.curseT -= dt) <= 0) n.curse = 0 } },
  overlay: pharOverlay,
  onEnrage: b => { const n = pharSt(b); toastMsg("The coffins burst open: ghosts rise!");
    for (const c of n.cof.slice(1)) { c.gone = true; bfx(b, "cof-burst", c.x, c.y - c.z, { ms: 90, s: 1 }); snd("spore-burst", { rate: .5 });
      const q = walkable(c.x, c.y) ? c : spotNear(b.x, b.y, 80, 200); const e = q && bspawn(b, "pghost", q.x, q.y, 2); if (e) Object.assign(e, { mhp: Math.round(b.mhp * .14), hp: Math.round(b.mhp * .14), atk: b.atk * .75, gs: "rise", gt: 0, inv: true }) } },
  atk: {
    // Command: every coffin that is free slams at his target, one after another.
    command: { seq: "atk-command", eseq: "atk-ecommand", t: [.4, .35, .2, .2, .9], rng: [0, 9999], cd: 6, w: 3, can: b => pharSt(b).cof.some(c => !c.gone && c.st === "hover"),
      strike: b => { snd("boss-roar", { rate: 1.3, vol: .5 }); let w = 0; for (const c of b.nb.cof) if (!c.gone && c.st === "hover") { bq(b, w, () => { if (c.st === "hover") slamAt(b, c, tgtOf(b), .45) }); w += .3 } } },
    // Curse bolt: purple skulls (roll, no parry); each hit stacks a slow. Enraged: two at a time.
    curse: { seq: "atk-curse", eseq: "atk-ecurse", t: [.4, .35, .15, .15, .9], rng: [120, 750], cd: 2.5, w: 3, multi: 1,
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 300, .5)); return (b.enraged ? [-.15, .15] : [0]).map(o => ({ shape: "line", x: s.x, y: s.y + 24, ang: q + o, len: 620, w: 30, col: "190,90,255" })) }, // purple: roll, it can't be parried
      strike: (b, a) => {
      const s = bFront(b, a.seq, 2, .7), base = aimAt(a, () => leadAng(s.x, s.y, 300)), n = b.enraged ? 2 : 1; snd("magic-cast", { rate: .7 });
      for (let v = 0; v < nPh(b, [1, 2, 3]); v++) bq(b, v * .3, () => { for (let i = 0; i < n; i++) bshot(b, "fx-skull", s.x, s.y, base + (n > 1 ? (i - .5) * .3 : 0) + rand(-.08, .08), 300, { r: 12, reflect: false, col: "#b070ff", life: 3, bfx: { rot: "dir", s: 1 }, onHit: () => curseHero(b), onGone: p => bfx(b, "fx-skullhit", p.x, p.y, { ms: 70, s: 1.2 }) }) }) } },
    // Binding wrap: a linen line flies along a red lane; caught = bound (mash 6 to break) or a heavy hit and a throw.
    wrap: { seq: "atk-wrap", rng: [100, 520], cd: 6, w: 2, stages: () => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "wrapAim" }, { f: 2, d: .5, ev: "fling" }, { f: [3, 4], d: .5 }, { f: 5, d: .9, rec: 1 }],
      wrapAim: (b, a) => aimLane(b, a, 520, ahead(.3, .6)),
      fling: (b, a) => { snd("swing", { rate: .8 }); const s = bFront(b, a.seq, 2, .7); bshot(b, "fx-binding", s.x, s.y, a.ang, 620, { force: 1, r: 14, reflect: false, life: .8, col: "#f2e6c8", bfx: { rot: "dir", s: .3 }, onHit: () => bindHero(b) }) } },
    // Hourglass (phase 2): sand crashes down on you, then in a ring round that spot: step out, then step back in.
    sands: { seq: "atk-command", eseq: "atk-ecommand", ph: 2, t: [.45, .35, .2, .2, .9], rng: [0, 9999], cd: 7, w: 2, multi: 1, strike: b => hourglass(b) },
    // Sun disk (phase 2): a beam sweeps across; hide behind a coffin.
    sun: { seq: "atk-sun", ph: 2, rng: [0, 9999], cd: 9, w: 2, stages: () => [{ f: 0, d: .5, tell: 1, face: 1, ev: "sunTell" }, { f: 1, d: .4, tell: 1 }, { f: [2, 3], cyc: .12, d: 2.2, ev: "sunGo", tick: sunTick }, { f: [4, 5], d: 1.1, rec: 1 }],
      sunTell: (b, a) => { a.dir = pick([-1, 1]); const q = angTo(b.x, b.y); a.a0 = q - a.dir * 1.3; a.a1 = q + a.dir * 1.3; a.ang = a.a0; snd("magic-cast", { rate: .5 }); // the cone: the whole sweep; hide behind a coffin
        telegraph(b, { shape: "cone", x: b.x, y: b.y, ang: q, half: 1.3, r: 820, t: .9 / a.spd * a.tellK }) }, sunGo: () => snd("fire-breath", { rate: .7, vol: .8 }) }
  }
};

/* ---------- 2011 Keys: KEY SWARM ----------
   "Recovered from the Jupiter Tape": a big brass master key with a face in its ring (angry when enraged) summons small
   gold keys, each with the same face and its OWN HP bar. They act like a flock of little creatures, never a clump:
   separation steering keeps them apart while they orbit the master key. One at a time (two with more players) a key turns
   toward you, backs up and shows its lane (red strip, then a glint), darts, overshoots, sits dazed (free hits) and flies
   back. From phase 2 the master key can line every key up into a wall with one gap and send them through together.
   Each small key dies on its own, with a burst. Smart answer: parry a darting key and it flies back into the master key.
   Alive at once: 3 / 4 / 5 by phase (+1 enraged), +2 for each extra player. Every game runs the keys for its own hero.
   The fight looks like found footage: scanlines, a REC dot and a 2011 timestamp.
   Enraged: SIGNAL LOST. Static, red keys (faster), and the master key's face turns angry. */
const keySt = b => nbs(b, () => ({ spawnT: .5 }));
const keyRing = b => ({ x: b.x, y: b.y - bLift(b) - b.h * .72 }); // where small keys come out (the ring with the face)
EDEF.skey = { n: "Key", hp: 90, atk: 8, sp: 0, r: 14, h: 34, gold: 0, ai: "skey", float: 1, col: "#ffd27a", col2: "#b8862a", parry: true, think: keyThink, draw: drawKey };
const keysOf = b => myFoes(b, "skey");
const keyCap = b => nPh(b, [3, 4, 5]) + (b.enraged ? 1 : 0) + 2 * (crowd(b) - 1);
function keysTick(b) { if (b.mode === "phase" || b.hide) return; for (const e of keysOf(b)) if (b.enraged && !e.red) e.red = 1 } // signal lost: every key turns red
// Pop n new keys out of the ring (the summon move, and the enrage).
function summonKeys(b, n) {
  const s = keyRing(b); let k = 0; snd("key-summon"); ring(s.x, s.y, 10, 90, "#ffe27a", .4, 5);
  for (let i = 0; i < n && keysOf(b).length < keyCap(b); i++) {
    const q = rand(0, 6.283), x = b.x + Math.cos(q) * 60, y = b.y + Math.sin(q) * 40;
    const e = bspawn(b, "skey", walkable(x, y) ? x : b.x, walkable(x, y) ? y : b.y, 99); if (!e) continue; k++; bq(b, i * .12, () => bfx(b, "fx-pop", e.x, e.y - 30, { ms: 50, s: 1 }));
    Object.assign(e, { ks: "pop", kt: -i * .12, red: b.enraged ? 1 : 0, atk: b.atk * .4, q, vx: 0, vy: 0, sx: s.x, sy: s.y, cd: rand(1, 2.2) + i * .4, rot: 0,
      onParry: perfect => keyReturn(b, e, perfect), dmgMul: () => e.ks === "daze" ? 1.5 : 1,
      onDie: x => { snd("key-die"); bfx(b, (x.red ? "kr" : "kb") + "-break", x.x, x.y - 30, { ms: 70, s: 2 }); burst(x.x, x.y - 30, 16, ["#ffe27a", "#d8a83a", "#ffffff"], 240, .5, 5); ring(x.x, x.y - 30, 4, 40, "#ffe27a", .25, 3) } });
  }
  return k;
}
// Separation: a push away from every other key closer than 64 px, so the flock spreads out.
function keySep(e, L) { let sx = 0, sy = 0; for (const o of L) if (o !== e) { const d = dist(e.x, e.y, o.x, o.y); if (d < 64 && d > .01) { const k = (64 - d) / 64; sx += (e.x - o.x) / d * k; sy += (e.y - o.y) / d * k } } return [sx, sy] }
function keySteer(e, tx, ty, sp, dt, L) {
  const [sx, sy] = keySep(e, L), d = dist(e.x, e.y, tx, ty), ax = (tx - e.x) / (d || 1) * Math.min(sp, d * 4) + sx * 260, ay = (ty - e.y) / (d || 1) * Math.min(sp, d * 4) + sy * 260, f = 1 - Math.exp(-6 * dt);
  e.vx = lerp(e.vx, ax, f); e.vy = lerp(e.vy, ay, f); e.x += e.vx * dt; e.y += e.vy * dt;
}
const darting = b => keysOf(b).filter(e => e.ks === "aim" || e.ks === "dart").length;
function keyThink(e, dt) {
  const b = e.minion; if (!b) return; e.kt += dt;
  if (b.state !== "fight") { e.dead = true; e.deadT = 0; e.quiet = 1; return }
  const L = keysOf(b), aimT = b.enraged ? .5 : .6;
  if (Math.abs(e.kx) + Math.abs(e.ky) > 30) return; // knocked back by a hit (js/foes.js moves it)
  if (e.ks === "pop") { const k = clamp(e.kt / .35, 0, 1); if (k >= 1) { e.ks = "orbit"; e.kt = 0 } return }
  if (e.ks === "orbit") { // circle the master key; when its turn comes (and few others are attacking), aim at the hero
    e.q += dt * (b.enraged ? 1.5 : 1.1); const i = L.indexOf(e), R = 120 + (i % 2) * 45;
    keySteer(e, b.x + Math.cos(e.q) * R, b.y + Math.sin(e.q) * R * .6, 260, dt, L); e.rot = Math.sin(T * 3 + e.q) * .3;
    if ((e.cd -= dt) <= 0 && !P.dead && dist(e.x, e.y, P.x, P.y) < 650) { if (darting(b) < 2 + crowd(b) - 1) keyAim(e, b, null, aimT); else e.cd = rand(.3, .8) }
    return;
  }
  if (e.ks === "form") { keySteer(e, e.fx, e.fy, 420, dt, []); e.rot = e.va; if (e.kt > e.formT) keyAim(e, b, e.va, aimT); return } // in the wall: hold the slot, then go together
  if (e.ks === "aim") { // backs up a little, turned toward its lane; the lane telegraph fills meanwhile
    e.x -= Math.cos(e.va) * 30 * dt; e.y -= Math.sin(e.va) * 30 * dt; e.rot = e.va;
    if (e.kt > aimT) { e.ks = "dart"; e.kt = 0; e.hit = 0; snd("key-dart", { vol: .6 }) } return }
  if (e.ks === "dart") {
    const sp = b.enraged ? 720 : 600; e.x += Math.cos(e.va) * sp * dt; e.y += Math.sin(e.va) * sp * dt;
    if (Math.random() < .7) part({ x: e.x, y: e.y - 30, vx: -Math.cos(e.va) * 60, vy: -Math.sin(e.va) * 60, life: .25, size: 4, col: e.red ? "#ff6a5a" : "#ffe27a", add: 1 });
    if (!e.hit && !P.dead && dist(e.x, e.y, P.x, P.y) < 26) { e.hit = 1; const r = hurtPlayer(e.atk, e); if (r === "parry") return }
    if (e.kt > e.dartT || !walkable(e.x, e.y)) { e.ks = "daze"; e.kt = 0; if (!walkable(e.x, e.y)) { e.x -= Math.cos(e.va) * 20; e.y -= Math.sin(e.va) * 20 } } return }
  if (e.ks === "daze") { e.rot = e.va + Math.sin(e.kt * 20) * .25 * (1 - e.kt); if (Math.random() < .2) part({ x: e.x + rand(-10, 10), y: e.y - 50, vy: -30, life: .3, size: 3, col: "#ffe27a", add: 1 }); if (e.kt > .9) { e.ks = "orbit"; e.kt = 0; e.cd = rand(1.4, 2.8) * (b.enraged ? .6 : 1) } return }
  if (e.ks === "back") { // parried: flies home into the master key
    e.x += Math.cos(e.va) * 760 * dt; e.y += Math.sin(e.va) * 760 * dt; e.va += clamp(angDiff(Math.atan2(b.y - b.h * .4 - e.y, b.x - e.x), e.va), -6 * dt, 6 * dt); e.rot = e.va;
    if (dist(e.x, e.y, b.x, b.y - b.h * .4) < b.r + 24 || e.kt > 1.2) { if (b.state === "fight" && !b.dead && !b.inv) { dealDmg(b, 3, { kb: 0, stop: .05, noCounter: 1 }); b.stagger = Math.max(b.stagger || 0, .5); if (window.NET) NET.stg(b, .5); popText(b.x, b.y - b.h - 20, "UNLOCKED!", "#ffe27a", true) } e.hp = 0; killFoe(e) } }
}
// t: the angle to fly (a formation), else at this game's hero where it is heading. The lane shows for the whole aim.
function keyAim(e, b, va, aimT) {
  const d = dist(e.x, e.y, P.x, P.y), lead = d / 600 * rand(.2, .7);
  e.va = va ?? Math.atan2(P.y + (P.vy || 0) * lead - e.y, P.x + (P.vx || 0) * lead - e.x); e.ks = "aim"; e.kt = 0;
  e.dartT = va !== undefined && va !== null ? .9 : clamp((d + 160) / (b.enraged ? 720 : 600), .45, 1);
  telegraph(b, { shape: "line", x: e.x, y: e.y, ang: e.va, len: e.dartT * (b.enraged ? 720 : 600), w: 30, t: aimT, glint: 0, snd: va == null ? 1 : 0, at: h => { if (e.ks === "aim") { h.x = e.x; h.y = e.y } } });
}
function keyReturn(b, e, perfect) { e.ks = "back"; e.kt = 0; e.va = Math.atan2(b.y - b.h * .4 - e.y, b.x - e.x); e.stagger = 0; e.kx = e.ky = 0; popText(e.x, e.y - 50, perfect ? "PERFECT!" : "RETURNED", "#ffe27a", true); snd("key-dart", { rate: 1.3 }) }
// Formation (phase 2): the keys line up in a wall beside the hero's lane with one gap, then all fly through at once.
function keyWall(b) {
  const L = keysOf(b).filter(e => e.ks === "orbit" || e.ks === "daze"); if (L.length < 3) return;
  const side = Math.random() < .5 ? -1 : 1, base = Math.atan2(P.y - b.y, P.x - b.x) + side * Math.PI / 2, va = base + Math.PI, // they fly across the hero's spot
    cx0 = P.x + Math.cos(base) * 300, cy0 = P.y + Math.sin(base) * 300 * .75, px = -Math.sin(base), py = Math.cos(base) * .75, gap = Math.floor(rand(0, L.length + 1));
  snd("key-summon", { rate: 1.3 }); popText(b.x, b.y - b.h - 20, "LINE UP!", "#ffe27a", true);
  L.forEach((e, i) => { const j = i + (i >= gap ? 1 : 0) - L.length / 2; Object.assign(e, { ks: "form", kt: 0, formT: .9, fx: cx0 + px * j * 62, fy: cy0 + py * j * 62, va }) });
}
function drawKey(e) {
  if (e.dead) return; const p = e.red ? "kr-" : "kb-", fly = e.ks === "dart" || e.ks === "back", seq = p + (e.ks === "pop" ? "spawn" : fly ? "dart" : e.ks === "aim" ? "aim" : e.flash > 0 ? "hit" : "hover"), n = bCount("keys", seq), i = e.ks === "pop" ? Math.min(n - 1, Math.floor(Math.max(0, e.kt) / .175)) : Math.floor(T * 10) % n;
  const k = e.ks === "pop" ? clamp(e.kt / .35, 0, 1) : 1, y = lerp(e.sy, e.y - 30 - e.z, k), x = lerp(e.sx, e.x, k);
  if (e.ks === "pop" && e.kt < 0) return;
  shadow(e.x, e.y, 9, .22);
  const flash = e.flash > 0 || (e.ks === "aim" && e.kt > .45 && Math.floor(T * 30) % 2), shake = e.ks === "aim" ? rand(-1.5, 1.5) : 0;
  const fc = Math.cos(e.rot) < 0 ? -1 : 1; // the art faces right: flying frames turn with the flight, hovering ones only flip
  if (!drawBFrame("keys", seq, i, x + shake, y, 2, fc, { rot: fly ? (fc < 0 ? e.rot - Math.PI : e.rot) : 0, tint: flash ? "#ffffff" : e.ks === "daze" ? "#ffe27a" : null, tintA: flash ? .8 : .35 })) { cx.fillStyle = e.red ? "#ff5a5a" : "#ffd27a"; cx.fillRect(x - 10, y - 3, 20, 6); cx.fillRect(x + 6, y - 7, 6, 14) }
  if (e.ks === "daze") for (let s = 0; s < 3; s++) { const q = T * 6 + s * 2.09; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(x + Math.cos(q) * 14 - 2), Math.round(y - 30 + Math.sin(q) * 4), 4, 4) }
  const w = 30, bx = Math.round(x - w / 2), by = Math.round(y - 38); cx.fillStyle = "#1a1230"; cx.fillRect(bx - 1, by - 1, w + 2, 6); cx.fillStyle = e.red ? "#ff5a4a" : "#ffd27a"; cx.fillRect(bx, by, Math.max(0, Math.round(w * e.hp / e.mhp)), 4); // its own HP bar
}
function keyRun(b, a, dt) { const r = runStep(b, a, dt, 900, 1.2, ["#bfe8ff", "#ffffff"]); if (r === "parry") return endAct(b, true); if (r === "wall") jumpStage(b, a, 3) }
function keyPull(b, a, dt) { // the key turns in the lock: everything nearby is dragged toward it
  if (P.dead || P.pin || P.z > 20) return; const d = dist(b.x, b.y, P.x, P.y);
  if (d < 280 && d > 40) { const g = Math.atan2(b.y - P.y, b.x - P.x); moveEnt(P, Math.cos(g) * 150 * dt, Math.sin(g) * 150 * dt) }
  if (d < 62 && !a.pullHit && (a.ph = (a.ph ?? .3) - dt) <= 0) { a.pullHit = 1; hurtPlayer(b.atk * .45, { x: b.x, y: b.y, noJump: 1 }, "area") } // one hit per stab, when the 0.3 s ring in turn() fills
}
function keySkip(b) { // tape glitch: static, gone, back somewhere else near its target
  snd("boss-teleport", { rate: 1.7 }); bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 });
  const q = spotNear(BT.x, BT.y, 160, 260); if (q) { b.x = q.x; b.y = q.y } bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 }); b.face = BT.x < b.x ? -1 : 1;
}
function lockRing(b) { // small keys in a ring round the target (with a gap), glowing, then they all fly in
  const x0 = BT.x, y0 = BT.y, n = 14, gap = Math.floor(rand(0, n)), q0 = rand(0, 6.283), f = bFrame(b.id, "fx-lockring", 0);
  bfx(b, "fx-lockring", x0, y0, { ground: true, ms: 220, s: f ? 440 / (f[2] * bK("keys")) : 1 }); snd("boss-tell", { rate: .8 });
  for (let i = 0; i < n; i++) { if (i === gap || i === (gap + 1) % n) continue; const q = q0 + i / n * 6.283, x = x0 + Math.cos(q) * 220, y = y0 - 24 + Math.sin(q) * 165;
    bshot(b, (b.enraged ? "kr" : "kb") + "-dart", x, y, Math.atan2(y0 - 24 - y, x0 - x), 300, { force: 1, arm: .9 + i * .02, r: 9, ghost: 1, life: 2.2, bfx: { rot: "dir", s: 1.5 } }) }
}
function keysOverlay(b, vx, vy, vw, vh) { // found footage
  if (dist(P.x, P.y, b.x, b.y) > 1300) return; cx.save();
  cx.fillStyle = "rgba(0,0,0,.13)"; for (let y = vy + Math.floor(T * 30) % 4; y < vy + vh; y += 4) cx.fillRect(vx, y, vw, 1);
  const mx = vx + vw / 2 - 30; cx.font = "bold 16px monospace"; cx.textAlign = "left"; cx.fillStyle = "#ff3a3a"; if (Math.floor(T * 2) % 2) { cx.beginPath(); cx.arc(mx, vy + 30, 7, 0, 6.283); cx.fill() } cx.fillText("REC", mx + 14, vy + 36); // top middle, clear of the HUD
  const s = Math.floor(T) % 60, m = Math.floor(T / 60) % 60; cx.fillStyle = "#ffffff"; cx.textAlign = "right"; cx.fillText(`JUL 14 2011  03:${String(12 + m % 48).padStart(2, "0")}:${String(s).padStart(2, "0")}`, vx + vw - 20, vy + vh - 24);
  if (b.enraged) { // signal lost: static blocks, a red cast, tearing lines
    cx.fillStyle = "rgba(255,40,40,.08)"; cx.fillRect(vx, vy, vw, vh);
    for (let i = 0; i < 10; i++) { cx.fillStyle = `rgba(${pick(["255,255,255", "120,120,120", "20,20,20"])},${rand(.15, .5)})`; cx.fillRect(vx + rand(0, vw), vy + rand(0, vh), rand(20, 140), rand(2, 10)) }
    if (Math.random() < .06) { cx.fillStyle = "rgba(200,200,200,.35)"; cx.fillRect(vx, vy + rand(0, vh), vw, rand(6, 30)) }
  }
  cx.restore();
}
NB.cfg.keys = {
  scale: 2, fxs: .7, r: 44, h: 190, wcol: "rgba(255,215,120,.9)", hw: 26, hh: 12, spd: 90, phases: [.66, .33], hover: 26, noHop: 1, pace: 1.25, idle: [1.0, .85, .7], poise: .1, eye: [.15, .66], // new art is true pixels (2 world px each, like the hero); the enraged rows are still the old painted sheet
  ms: { dormant: 800, idle: 180, move: 140 }, enrageSeq: "atk-signal",
  always: b => keysTick(b), overlay: keysOverlay,
  onEnrage: b => { toastMsg("SIGNAL LOST"); summonKeys(b, 2) },
  atk: {
    // Summon: the ring flares and small keys pop out (up to the cap).
    summon: { seq: "cast", stages: () => castSt(.5, .25, .6), rng: [0, 9999], cd: 4, w: 5, can: b => keysOf(b).length < keyCap(b), tg: b => ({ x: b.x, y: b.y, r: 90, col: "255,215,120", glint: 0 }), strike: b => summonKeys(b, nPh(b, [2, 3, 3]) + crowd(b) - 1) },
    // Key volley: a fan of small key darts from the ring along the shown lanes (white ring: parry them). Enraged: two fans, curving.
    volley: { seq: "atk-volley", eseq: "atk-evolley", t: [.45, .35, .15, .15, .8], rng: [0, 9999], cd: 3.5, w: 3, multi: 1,
      tg: (b, a) => { const s = keyRing(b), n = nPh(b, [5, 7, 9]), q = aimAt(a, () => towardP(b, s.x, s.y)); const L = []; for (let i = 0; i < n; i++) L.push({ shape: "line", x: s.x, y: s.y + 24, ang: q + (i - (n - 1) / 2) * .14, len: 520, w: 18 }); return L },
      strike: b => {
        const s = keyRing(b), n = nPh(b, [5, 7, 9]), base = aimAt(b.act, () => towardP(b, s.x, s.y)); snd("key-dart", { rate: .8 });
        if (b.enraged) for (let i = 0; i < n; i++) telegraph(b, { shape: "line", x: s.x, y: s.y + 24, ang: base + (i - (n - 1) / 2) * .14, len: 520, w: 18, t: .45, snd: 0, glint: 0 }); /* the second fan flies the same lanes: keep them shown */
        for (let w = 0; w < (b.enraged ? 2 : 1); w++) for (let i = 0; i < n; i++) bq(b, w * .35 + i * .04, () => bshot(b, (b.enraged ? "kr" : "kb") + "-dart", s.x, s.y, base + (i - (n - 1) / 2) * .14, 380, { r: 9, life: 1.4, bfx: { rot: "dir", s: 1.5 } })) } }, /* life 1.4 s x 380 = the 520 px lanes */
    // Master key: stabs along a lane, then turns like a key in a lock and drags you in (the ring shows the pull). Phase 3: may skip to a new spot first.
    stab: { seq: "atk-stab", eseq: "atk-estab", rng: [0, 700], cd: 3.5, w: 3, stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .4, tell: 1, face: 1, ev: "aim" }, { f: 2, d: .32, ev: "strike", tick: keyRun }, { f: [3, 4], cyc: .15, d: .8, ev: "turn", tick: keyPull }, { f: 5, d: 1.0, rec: 1 }],
      aim: (b, a) => { if (b.phase > 2 && Math.random() < .45) keySkip(b); aimLane(b, a, 300); const ex = b.x + Math.cos(a.ang) * 300, ey = b.y + Math.sin(a.ang) * 300; telegraph(b, { x: ex, y: ey, r: 150, col: "190,90,255", t: .4 / a.spd * a.tellK + .32, snd: 0, glint: 0 }) },
      strike: () => snd("dash", { rate: .6 }),
      turn: (b, a) => { snd("boss-teleport", { rate: .6 }); bfx(b, "fx-pull", b.x, b.y, { loop: 1, life: .8 / a.spd, ms: 90, s: 2.4, ground: true }); bfx(b, "fx-impact", b.x + b.face * 70, b.y - 20, { ms: 60, s: 1.5 }); telegraph(b, { x: b.x, y: b.y, r: 62, t: .3, snd: 0 }) } },
    // Line up (phase 2): every small key forms a wall beside you with one gap, then they all fly through together.
    wall: { seq: "cast", ph: 2, stages: () => castSt(.4, .2, 1.6), rng: [0, 9999], cd: 8, w: 3, can: b => keysOf(b).filter(e => e.ks === "orbit" || e.ks === "daze").length >= 3, strike: b => keyWall(b) },
    // Lock ring (phase 2): keys circle you, then close in; get out through the gap.
    lock: { seq: "atk-lock", ph: 2, t: [.5, .4, .2, .2, .9], rng: [0, 9999], cd: 7, w: 2, multi: 1, tg: b => ({ x: BT.x, y: BT.y, r: 220, col: "255,215,120", glint: 0 }), strike: b => lockRing(b) },
    // Static skip (phase 3): the tape skips, it reappears next to you and stabs.
    skip: { seq: "atk-skip", ph: 3, rng: [0, 9999], cd: 6, w: 2, quick: 1, next: () => "stab", stages: () => [{ f: [0, 1], cyc: .05, d: .2, ev: "skipOut" }, { f: [2, 3], cyc: .1, d: .3 }, { f: [4, 5], cyc: .1, d: .2, ev: "skipIn" }],
      skipOut: b => { snd("boss-teleport", { rate: 1.6 }); bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 }) }, skipIn: b => keySkip(b) }
  }
};

