/* Eternal Realms: the four newer guardians. They run on the shared boss controller in js/bosses.js, which is loaded after
   this file and merges NB into its tables (BFILE, BALIAS, BCFG). Each keeps its fight state in b.nb (cleared with the boss).
   v2 (Design/Boss-Movesets-v2.md 3.3, 3.6, 3.9, 3.12): every move shows where it lands before it lands, tracks late (the
   controller re-aims tg shapes until 0.2 s before the hit), strings of 2-4 hits come 0.25-0.35 s apart, and each boss has a
   fast punish move for a hero who dashed through a strike.
     Forgemaster  (Ashfall terrace, Lv 14):     FORGES WEAPONS (and they heat up)
     Storm Stag   (Meadows terrace, Lv 3):      LIGHTNING RODS
     Sand Pharaoh (Dunes summit, Lv 10):        TWO KINDS OF COVER (and living coffins)
     2011 Keys    (Frostpeak summit, Lv 20):    BREAKABLE TEETH (and a key swarm)
   Art: assets/sprites/bosses/{forgemaster,storm-stag,sand-pharaoh,keys-2011}, cut by tools/bosses/build.py. New move rows
   (tools/bosses/V2-SEQUENCES.md) point at today's rows through NB.alias until the real art exists.
   Uses js/engine.js, js/game.js, js/foes.js (EDEF, steer) and, at run time, the helpers in js/bosses.js. */
const NB = {
  file: { forge: "forgemaster", stag: "storm-stag", pharaoh: "sand-pharaoh", keys: "keys-2011" },
  // New v2 rows borrow today's rows until ART-BOSSES paints them (then these aliases do nothing: a row that exists wins).
  alias: {
    forge: { "atk-throw": "atk-lunge", "atk-shield": "atk-slam", "atk-sthrow": "atk-toss", "move-shield": "move", "atk-master": "atk-comboa", "fx-heat": "fx-sparks" },
    stag: { "atk-lanes": "atk-bellow", "atk-swipe": "atk-stomp", "atk-gather": "atk-ebellow", "fx-rod": "fx-mark", "fx-bolt": "fx-strike", "fx-print": "fx-mark" },
    pharaoh: { "atk-decoy": "atk-command", "atk-face": "atk-sun" },
    // keys-attacks.png is not painted yet: its moves borrow body rows until it is (then delete these).
    keys: { "atk-volley": "cast", "atk-stab": "cast", "atk-lock": "cast", "atk-summon": "cast", "atk-rewind": "atk-skip", "atk-drop": "atk-signal", "atk-keyhole": "stagger" }
  },
  cfg: {}
};
const nbs = (b, init) => b.nb || (b.nb = init()); // per-fight state, made on first use
const tgtOf = b => b.tgtP && !b.tgtP.gone ? b.tgtP : P; // whom b is after (BT is only right while its own update runs)
// Draws an effect frame scaled to a width in world px.
function fitFx(id, seq, i, x, y, w, o) { const f = bFrame(id, seq, i); return f ? drawBFrame(id, seq, i, x, y, w / (f[2] * bK(id)), 1, o) : false }
const segDist = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, k = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); return dist(px, py, x0 + dx * k, y0 + dy * k) };
// A segment (beam, bolt lane) that stays live for dur s, longer than one dash's i-frames.
const nbSeg = (b, x0, y0, x1, y1, w, mult, dur) => linger(b, dur ?? .25, () => segHit(b, x0, y0, x1, y1, w, mult));
// A cone on the ground (drawn squashed like every telegraph: the test uses the same ellipse), live dur s.
const nbCone = (b, x, y, ang, half, r, mult, dur) => linger(b, dur ?? .22, () => { if (P.dead) return; const dx = P.x - x, dy = (P.y - y) / .6; if (Math.hypot(dx, dy) < r + 8 && Math.abs(angDiff(Math.atan2(dy, dx), ang)) < half) { const h = hurtPlayer(b.atk * mult, { x, y, noJump: 1 }, "area"); if (h) b.hitAt = b.clock; return h } });

/* ---------- Forgemaster: FORGES WEAPONS ----------
   Fights with a hammer, then a spear, then a greatsword (and from phase 2 a tower shield), each with its own moves. About every
   22 s it walks back to its anvil and forges the next weapon (2.6 s). Hit the anvil 3 times while it forges and it breaks: the
   Forgemaster fights with a dud blade (weak; the first parry stuns it 3 s) until its next phase, when the anvil is whole again.
   HEAT: every new weapon is grey. After 3 moves it glows orange: 20 % more reach and a fire trail. Only a glowing weapon can
   be SHATTERED (a charged hit or a parry), which sends it back to the anvil at once.
   Hammer: slam (low shock ring, two pulses from phase 2) and toss (2-3 hammers that come back). Spear: a string of 3-4
   thrusts that re-aim, a vault, and a throw on a chain (two hits). Greatsword: a 200 degree cleave into a rising fire wave.
   Shield (phase 2): blocks every hit from the front (shield-break weapons do double); a bash, then a shield throw leaves its
   front open for 3.5 s. Hit the back.
   Enraged: FUSED WEAPON, always glowing and never forged again. One weapon with a blade, a hammer head and a spear tip; every
   move can chain straight into another weapon's move, and the MASTER FORGE string is six hits: slam, two thrusts, cleave,
   fire wave, quake. */
const FW = ["hammer", "spear", "sword"], FWN = { hammer: "HAMMER!", spear: "SPEAR!", sword: "GREATSWORD!", shield: "TOWER SHIELD!", bare: "DUD BLADE!", fused: "FUSED BLADE!" };
const fwOk = w => b => { const x = b.nb && b.nb.wpn; return x === w || (x === "fused" && w !== "bare" && w !== "shield") };
const fwList = b => b.phase > 1 ? [...FW, "shield"] : FW;
const fNext = b => b.nb && b.nb.wpn === "fused" && Math.random() < .65 ? pick(["slam", "lunge", "cleave", "rising", "toss", "vault", "throw"].filter(k => k !== b.hist[0])) : null;
const forgeSt = b => nbs(b, () => ({ wpn: "hammer", forgeT: 16, broke: false, anvil: null, ax: 0, ay: 0, wreck: null, sw: 0, hot: false, open: 0, lastA: null }));
const nbHR = (b, r) => r * (b.nb && b.nb.hot ? 1.2 : 1); // a glowing weapon reaches 20 % further
function nbTrail(b, x, y) { if (b.nb && b.nb.hot) bpool(b, x, y, null, 34, 3, b.atk * .3, { fill: "rgba(255,110,40,.5)", cols: ["#ffb86a", "#ff5a2a"], bfx: null, lava: 1 }) } // fire left by a glowing weapon
function nbShatter(b) { // a glowing weapon breaks: back to the anvil
  const n = b.nb; if (!n || !n.hot || n.wpn === "fused") return; n.hot = false; n.sw = 0; n.forgeT = 0; n.wpn = "bare";
  popText(b.x, b.y - b.h - 40, "WEAPON SHATTERED!", "#ffe27a", true); snd("boss-slam", { rate: 1.5 }); shake(.5); burst(b.x + b.face * 40, b.y - b.h * .5, 24, ["#ffd27a", "#ff9a3a", "#ffffff"], 300, .5, 5);
  b.stagger = Math.max(b.stagger || 0, 1.8); if (window.NET) NET.stg(b, 1.8);
}
EDEF.anvil = { n: "Anvil", hp: 3, atk: 0, sp: 0, r: 30, h: 56, gold: 0, ai: "anvil", col: "#5a5a6a", col2: "#ff9a3a", parry: false, think: e => { e.x = e.ax; e.y = e.ay; e.kx = e.ky = 0 }, draw: drawAnvil };
function forgeTick(b, dt) {
  const n = forgeSt(b);
  if (!n.ax) { const q = walkable(b.hx - 120, b.hy) ? { x: b.hx - 120, y: b.hy } : spotNear(b.hx, b.hy, 90, 170) || { x: b.hx, y: b.hy + 70 }; n.ax = q.x; n.ay = q.y }
  if (!n.broke && (!n.anvil || n.anvil.dead || !FOES.includes(n.anvil))) { const e = bspawn(b, "anvil", n.ax, n.ay, 1); if (e) { n.anvil = e; Object.assign(e, { ax: n.ax, ay: n.ay, dmgMul: () => 0, onDie: () => anvilBreak(b) }) } } // every hit takes 1 of its 3 HP
  const forging = b.act && b.act.k === "forge" && b.act.si === 1;
  if (n.anvil) n.anvil.inv = !forging || b.enraged;
  if (n.open > 0) n.open -= dt;
  const a = b.act; if (a !== n.lastA) { n.lastA = a; if (a && !["forge", "close"].includes(a.k) && !["bare", "shield", "fused"].includes(n.wpn) && !n.hot && ++n.sw >= 3) { n.hot = true; popText(b.x, b.y - b.h - 40, "THE WEAPON GLOWS!", "#ffb86a", true); snd("charged-slash", { rate: .7 }); burst(b.x + b.face * 40, b.y - b.h * .5, 14, ["#ffd27a", "#ff9a3a", "#ffffff"], 220, .5, 5) } } // the 3rd move heats it
  const hot = n.hot || n.wpn === "fused"; b.cfg.filter = hot ? "sepia(.45) saturate(2) brightness(1.15)" : undefined;
  if (hot && Math.random() < dt * 18) part({ x: b.x + b.face * b.r * .9 + rand(-10, 10), y: b.y - rand(20, b.h * .7), vy: -rand(40, 90), life: .4, size: 4, col: pick(["#ffd27a", "#ff8a3a"]), add: 1 });
  if (!b.enraged && !b.follow && !n.broke && b.mode === "idle" && !b.act && !(b.stagger > 0) && (n.forgeT -= dt) <= 0) { n.forgeT = 22; startAct(b, "forge") }
}
function anvilBreak(b) {
  const n = b.nb; n.broke = true; n.wpn = "bare"; n.hot = false; n.wreck = { x: n.ax, y: n.ay };
  popText(n.ax, n.ay - 90, "ANVIL BROKEN!", "#ffe27a", true); snd("boss-slam", { rate: 1.6 }); shake(.45); burst(n.ax, n.ay - 24, 22, ["#5a5a6a", "#ff9a3a", "#ffffff"], 260, .5, 6);
  if (b.act && b.act.k === "forge") endAct(b, true); b.stagger = 2; popText(b.x, b.y - b.h - 30, FWN.bare, "#ffb86a", true);
}
function walkAnvil(b, a, dt) {
  const n = b.nb, tx = n.ax + 80, ty = n.ay, d = dist(b.x, b.y, tx, ty); b.face = -1;
  if (d < 24 || a.st > 4) { b.x = tx; b.y = ty; return jumpStage(b, a, 1) }
  const g = Math.atan2(ty - b.y, tx - b.x), s = Math.min(d, 380 * dt); moveEnt(b, Math.cos(g) * s, Math.sin(g) * s);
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
// Fire waves: the telegraph strip, the art and the hitbox are all 48 px wide (G13: it used to hit 90 px wide).
const waveTg = (b, a, lines, more) => { const p = groundFront(b, a), q = aimAt(a, () => angTo(p.x, p.y)); return lines.map(o => ({ shape: "line", x: p.x, y: p.y, ang: q + o, len: 600, w: 48, more })) };
const forgeWave = (b, a, lines) => { const p = groundFront(b, a), q = aimAt(a, () => angTo(p.x, p.y)); snd("fire-breath", { rate: 1.2 }); for (const o of lines) bline(b, p.x, p.y, q + o, "fx-firewave", { sp: 380, len: 48, life: 1.58, dmg: b.atk * .9, cols: ["#ffb86a", "#ff5a2a"], fill: "rgba(255,150,60,.55)", bfx: { id: b.id, seq: "fx-firewave", s: bScale(b, "fx-firewave"), ms: 80 } }) };
const fgRiseLines = b => nPh(b, [[0], [-.3, 0, .3], [-.36, -.12, .12, .36]]);
const nbBashRun = (b, a, dt) => { const s = Math.min(a.goal ?? 0, 1500 * dt); a.goal = (a.goal ?? 0) - s; if (moveEnt(b, Math.cos(a.ang) * s, Math.sin(a.ang) * s)) a.goal = 0 };
NB.cfg.forge = {
  scale: 2, r: 50, h: 150, /* true-pixel art (tools/bosses/grid-forge.json, fx: grid-forge-fx.json) */ wcol: "rgba(255,160,80,.9)", hw: 34, hh: 14, spd: 74, phases: [.66, .33], pace: 1.2, idle: [.9, .75, .5], poise: .14,
  ms: { dormant: 700, idle: 210, move: 150 }, enrageSeq: "atk-fuse", noEMove: 1, // its enraged move row is a strike, not a walk
  vs: { "shield-break": b => b.nb && b.nb.wpn === "shield" ? 2 : 1 }, // the tower shield breaks twice as fast
  punish: ["lunge", "slam", "cleave", "bash", "bare"],
  always: (b, dt) => forgeTick(b, dt),
  dmgMul: (b, o) => { const n = b.nb; if (!n || o.peek) return 1;
    if (n.hot && n.wpn !== "fused" && !o.refl && P.hit && P.hit.chg && T - P.swingAt < .3) nbShatter(b); // a charged hit shatters a glowing weapon
    if (n.wpn === "shield" && !(n.open > 0) && !(b.stagger > 0) && (P.x - b.x) * b.face > 0) { if (b.clangT <= 0) { b.clangT = .3; sparks(b.x + b.face * b.r, b.y - b.h * .5, 6, ["#c8b8c8", "#ffffff"], 220); snd("parry", { rate: 2, vol: .3 }) } return .2 } // the shield soaks hits from the front
    return 1 },
  onParried: b => { const n = b.nb; if (!n) return; if (n.wpn === "bare") { b.stagger = Math.max(b.stagger || 0, 3); if (window.NET) NET.stg(b, 3); popText(b.x, b.y - b.h - 40, "DUD BLADE!", "#ffe27a", true) } else nbShatter(b) },
  moveSeq: b => { const w = b.nb && b.nb.wpn; return w === "spear" || w === "sword" || w === "bare" || w === "shield" ? "move-" + w : null }, // walk with the weapon in hand (forge-attacks-3.png)
  pose: b => { const w = b.nb && b.nb.wpn; return w === "spear" ? ["atk-lunge", 0] : w === "sword" ? ["atk-rising", 0] : w === "bare" ? ["atk-bare", 5] : w === "shield" ? ["atk-shield", 0] : null }, // stance for the weapon in hand
  ground: b => { const n = b.nb; if (!n) return; const w = n.wreck; if (w && !drawBFrame("forge", "pr-anvil", 5, w.x, w.y, BCFG.forge.scale * seqK("forge", "pr-anvil") * .8, 1)) { cx.fillStyle = "#3a3a46"; cx.fillRect(w.x - 24, w.y - 10, 48, 10) }
    if (n.hot || n.wpn === "fused") { cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(b.x, b.y - b.h * .35, 100 + Math.sin(T * 8) * 6, "rgba(255,140,50,.28)"); cx.restore() } },
  onPhase: (b, p) => { const n = forgeSt(b); n.broke = false; n.wreck = null; n.hot = false; n.sw = 0; if (p === 2) { n.wpn = "shield"; popText(b.x, b.y - b.h - 30, FWN.shield, "#ffb86a", true) } else if (n.wpn === "bare") { n.wpn = "hammer"; popText(b.x, b.y - b.h - 30, FWN.hammer, "#ffb86a", true) } }, // a new phase mends the anvil
  onEnrage: b => { const n = forgeSt(b); n.wpn = "fused"; n.hot = true; popText(b.x, b.y - b.h - 50, FWN.fused, "#ffb86a", true) },
  atk: {
    // Forge: never picked; forgeTick starts it every 22 s. Walk to the anvil, forge (the anvil can be hit), new weapon.
    forge: { seq: "atk-forge", rng: [0, 0], w: 0, can: () => false, stages: (b, a) => [{ seq: "move", f: [0, 1, 2], cyc: .15, d: 9, ev: "toAnvil", tick: walkAnvil }, { seq: "atk-forge", f: [0, 1, 2, 3, 4, 5], cyc: .13, d: 2.6 * a.spd, ev: "forgeGo", tick: forgeHammer }, { seq: "atk-forge", f: 5, d: .5, rec: 1, ev: "forged" }],
      toAnvil: b => popText(b.x, b.y - b.h - 20, "TO THE ANVIL!", "#ffb86a", true),
      forgeGo: b => { popText(b.nb.ax, b.nb.ay - 90, "HIT THE ANVIL!", "#ffe27a", true); snd("boss-tell") },
      forged: b => { const n = b.nb; if (n.broke) return; const L = fwList(b); n.wpn = L[(L.indexOf(n.wpn) + 1) % L.length]; n.sw = 0; n.hot = false; n.open = 0; popText(b.x, b.y - b.h - 30, FWN[n.wpn], "#ffb86a", true); snd("charged-slash", { rate: .8 }); burst(b.x, b.y - b.h * .5, 18, ["#ffd27a", "#ff9a3a", "#ffffff"], 260, .5, 5) } },
    // Hammer: slam (a low shock ring: jump or dash it; phase 2: a second pulse 0.28 s later) and toss (2-3 hammers that come back).
    slam: { seq: "atk-slam", stages: (b, a) => stdA(b, a, .4, .32, .1, .2, .9), rng: [0, 200], cd: 2.2, w: 3, can: fwOk("hammer"), next: b => fNext(b) || (b.phase > 1 && Math.random() < .4 ? "toss" : null), tell: (b, a) => { const p = groundFront(b, a); tele(b, a, p.x, p.y, nbHR(b, 76)) },
      strike: (b, a) => { const p = groundFront(b, a), r = nbHR(b, 76); shake(.45); snd("boss-slam"); areaHit(b, p.x, p.y, r - 8, 1.2); nbTrail(b, p.x, p.y); bfx(b, "fx-sparks", p.x, p.y - 20, { ms: 50 }); bwave(b, p.x, p.y, "fx-ring", { sp: 300, low: 1 });
        if (b.phase > 1) { telegraph(b, { x: p.x, y: p.y, r, t: .28, snd: 0, glint: 0 }); bq(b, .28, () => { shake(.4); snd("boss-slam", { rate: 1.2 }); areaHit(b, p.x, p.y, r - 8, 1); bwave(b, p.x, p.y, "fx-ring", { sp: 260, low: 1 }) }) } } },
    toss: { seq: "atk-toss", stages: (b, a) => stdA(b, a, .4, .35, .12, .2, .9), rng: [140, 650], cd: 3.2, w: 2, can: fwOk("hammer"), next: fNext,
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7), n = Math.min(4, nPh(b, [1, 2, 3]) + (coop(b) > 0 ? 1 : 0)), sp = clamp(dist(s.x, s.y, BT.x, BT.y - 24) / .5, 360, 1000), q = aimAt(a, () => leadAng(s.x, s.y, sp, .8)); return Array.from({ length: n }, (_, i) => ({ shape: "line", x: s.x, y: s.y + 24, ang: q + (i - (n - 1) / 2) * .36, len: sp * .5 + 40, w: 44 })) },
      strike: (b, a) => {
        const s = bFront(b, a.seq, 2, .7), n = Math.min(4, nPh(b, [1, 2, 3]) + (coop(b) > 0 ? 1 : 0)), sp = clamp(dist(s.x, s.y, BT.x, BT.y - 24) / .5, 360, 1000), q = aimAt(a, () => leadAng(s.x, s.y, sp, .8)); snd("swing-heavy", { rate: .7 });
        for (let i = 0; i < n; i++) { const p = bshot(b, "fx-hammer", s.x, s.y, q + (i - (n - 1) / 2) * .36, sp, { force: 1, r: 18, dmg: b.atk * 1.1, life: 1.4, bfx: { rot: "spin" } });
          if (p) bq(b, .5, () => { p.tgt = { x: b.x, y: b.y + 24 }; p.home = 9; p.homeT = 9 }) } } }, // boomerang: it turns back to the Forgemaster
    // Spear: a string of 3 thrusts (4 when enraged), each re-aimed and shown 0.2 s before it lands; a vault; a throw on a chain.
    lunge: { seq: "atk-lunge", rng: [0, 260], cd: 2.8, w: 3, can: fwOk("spear"), next: fNext, hit: { r: 56, dmg: .9 },
      stages: (b, a) => { const s = [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "lungeAim" }], n = nPh(b, [3, 3, 4]); for (let i = 0; i < n; i++) { s.push({ f: 2 + i % 3, d: .12 * a.spd, live: 1, ev: "thrust" }); if (i < n - 1) s.push({ f: 1, d: .2 * a.spd, ev: "reThrust" }) } s.push({ f: 5, d: 1.0, rec: 1 }); return s },
      lungeAim: (b, a) => aimLane(b, a, 200, ahead(.2, .5)),
      reThrust: (b, a) => { aimLane(b, a, 200, ahead(.12, .8)); telegraph(b, { shape: "line", x: b.x, y: b.y - 10, ang: a.ang, len: 200, w: (b.r + 16) * 2, t: .2, snd: 0, glint: 0 }) },
      thrust: (b, a) => { a.hit = 0; moveEnt(b, Math.cos(a.ang) * 48, Math.sin(a.ang) * 48); nbTrail(b, b.x, b.y); snd("swing", { rate: 1.2 }) } },
    vault: { seq: "atk-vault", rng: [160, 600], cd: 5, w: 2, can: fwOk("spear"), next: fNext,
      stages: (b, a) => stdA(b, a, .4, .35, .1, .15, 1.0),
      tg: b => { const q = ahead(.5, .7), ok = walkable(q.x, q.y); return { x: ok ? q.x : BT.x, y: ok ? q.y : BT.y, r: nbHR(b, 72), more: .6 } }, // the landing spot follows you until 0.2 s before the jump
      strike: (b, a) => { const h = a.tgH && a.tgH[0], q = h ? { x: h.x, y: h.y } : BT, r = nbHR(b, 72); snd("jump", { rate: .6 }); bjump(b, q.x, q.y, .6, 160, () => { shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, r - 8, 1.3); nbTrail(b, b.x, b.y); bwave(b, b.x, b.y, "fx-ring", { sp: 260, life: .8, low: 1 }); bfx(b, "fx-sparks", b.x, b.y - 20, { ms: 50 }) }, true) } },
    // Spear throw: flies at where you are going, then is pulled back on a chain along a shown line (two hits).
    throw: { seq: "atk-throw", stages: (b, a) => stdA(b, a, .42, .35, .1, .25, 1.0), rng: [190, 720], cd: 5, w: 2, can: fwOk("spear"), next: fNext,
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7); return { shape: "line", x: s.x, y: s.y + 24, ang: aimAt(a, () => leadAng(s.x, s.y, 820, .9)), len: 520, w: 34 } },
      strike: (b, a) => { const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 820, .9)); snd("swing-heavy", { rate: 1.2 });
        bshot(b, "fx-hammer", s.x, s.y, q, 820, { force: 1, r: 14, reflect: false, dmg: b.atk * 1, life: .63, bfx: { rot: "dir", s: .6 }, onGone: p => { const x = p.x, y = p.y; telegraph(b, { shape: "line", x, y, x1: b.x, y1: b.y - 24, w: 36, t: .4, snd: 0, glint: 0 }); bq(b, .4, () => { snd("swing", { rate: 1.4 }); sparks(x, y, 8, ["#ffd27a", "#ffffff"], 260); nbSeg(b, x, y, b.x, b.y - 24, 20, .9, .3) }) } }) } },
    // Greatsword: a 200 degree cleave (live 0.2 s) into a rising slash that sends a fire wave.
    cleave: { seq: "atk-cleave", stages: (b, a) => stdA(b, a, .42, .3, .12, .15, .9), rng: [0, 210], cd: 2.2, w: 3, can: fwOk("sword"), next: b => fNext(b) || (b.phase > 1 && Math.random() < .5 ? "rising" : null), tell: (b, a) => { a.arc = nbHR(b, 175); a.arcK = 1.11 }, // 1.11 x 90 degrees = the 200 degrees it hits
      strike: b => { snd("swing-heavy", { rate: .7 }); shake(.35); arcHit(b, nbHR(b, 175), Math.PI * .555, 1.3); nbTrail(b, b.x + b.face * 110, b.y) } },
    rising: { seq: "atk-rising", stages: (b, a) => stdA(b, a, .4, .35, .12, .15, .9), rng: [100, 650], cd: 3, w: 3, can: fwOk("sword"), next: fNext, tg: (b, a) => waveTg(b, a, fgRiseLines(b), .1), strike: (b, a) => forgeWave(b, a, fgRiseLines(b)) },
    // Dud blade (the anvil broke): a slow, weak jab. The first parry stuns it for 3 s.
    bare: { seq: "atk-bare", t: [.5, .45, .15, .2, 1.4], rng: [0, 150], cd: 1.5, w: 3, can: fwOk("bare"), hit: { r: 50, dmg: .6 }, strike: () => snd("swing", { rate: .7 }) },
    // Tower shield (phase 2): bash (the lane shows where it rushes), then maybe the shield throw: a boomerang that leaves its front open.
    bash: { seq: "atk-shield", rng: [0, 300], cd: 3, w: 3, can: fwOk("shield"), hit: { r: 64, dmg: 1.1 }, next: () => Math.random() < .55 ? "sthrow" : null,
      stages: (b, a) => { const s = stdA(b, a, .4, .32, .2, .2, .9); s[2].tick = nbBashRun; return s },
      tg: (b, a) => ({ shape: "line", x: b.x, y: b.y - 10, ang: aimAt(a, () => angTo(b.x, b.y)), len: 250, w: 128 }),
      strike: (b, a) => { a.ang = aimAt(a, () => angTo(b.x, b.y)); a.goal = 230; a.hit = 0; b.face = Math.cos(a.ang) < 0 ? -1 : 1; snd("swing-heavy", { rate: .6 }); shake(.3) } },
    sthrow: { seq: "atk-sthrow", rng: [0, 700], cd: 6, w: 2, can: fwOk("shield"), stages: (b, a) => stdA(b, a, .4, .3, .12, .2, 1.1),
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7); return { shape: "line", x: s.x, y: s.y + 24, ang: aimAt(a, () => leadAng(s.x, s.y, 520, .8)), len: 340, w: 48 } },
      strike: (b, a) => { const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 520, .8)); snd("swing-heavy", { rate: .6 }); b.nb.open = 3.6; popText(b.x, b.y - b.h - 30, "SHIELD THROWN! HIT HIM!", "#ffe27a", true);
        const p = bshot(b, "fx-hammer", s.x, s.y, q, 520, { force: 1, r: 22, dmg: b.atk * 1.1, life: 2.8, bfx: { rot: "spin" } }); if (p) bq(b, .65, () => { p.tgt = { x: b.x, y: b.y + 24 }; p.home = 9; p.homeT = 9 }) } },
    // Fused weapon (enraged): hammer-head smash straight into a spear thrust; a cleave straight into a rising fire wave; and the master string.
    comboa: { seq: "atk-comboa", rng: [0, 260], cd: 4, w: 2, can: b => b.nb && b.nb.wpn === "fused", next: fNext, hit: { r: 58, dmg: 1.0 },
      stages: (b, a) => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "smashAim" }, { f: 2, d: .15, ev: "smash" }, { f: 3, d: .25 * a.spd, face: 1, ev: "thrustAim" }, { f: 4, d: .14, live: 1, ev: "thrust" }, { f: 5, d: 1.0, rec: 1 }],
      smashAim: (b, a) => { const p = groundFront(b, a); bmark(b, p.x, p.y, 80, .3 / a.spd * a.tellK) },
      smash: (b, a) => { const p = groundFront(b, a); shake(.5); snd("boss-slam"); areaHit(b, p.x, p.y, 72, 1.2); nbTrail(b, p.x, p.y); bwave(b, p.x, p.y, "fx-ring", { sp: 300, low: 1 }) },
      thrustAim: (b, a) => { aimLane(b, a, 200, ahead(.15, .7)); telegraph(b, { shape: "line", x: b.x, y: b.y - 10, ang: a.ang, len: 200, w: (b.r + 16) * 2, t: .25, snd: 0, glint: 0 }) }, thrust: (b, a) => { a.hit = 0; moveEnt(b, Math.cos(a.ang) * 70, Math.sin(a.ang) * 70); snd("swing", { rate: 1.1 }) } },
    combob: { seq: "atk-combob", rng: [0, 320], cd: 4, w: 2, can: b => b.nb && b.nb.wpn === "fused", next: fNext, tg: (b, a) => waveTg(b, a, [-.3, 0, .3], .75),
      stages: (b, a) => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "cleaveAim" }, { f: 2, d: .15, ev: "cleaveHit" }, { f: 3, d: .3, tell: 1, face: 1 }, { f: 4, d: .15, ev: "riseWave" }, { f: 5, d: 1.0, rec: 1 }],
      cleaveAim: (b, a) => { a.arc = 175; a.arcK = 1.11 }, cleaveHit: (b, a) => { a.arc = 0; snd("swing-heavy", { rate: .7 }); arcHit(b, 175, Math.PI * .555, 1.2); nbTrail(b, b.x + b.face * 110, b.y) },
      riseWave: (b, a) => forgeWave(b, a, [-.3, 0, .3]) },
    // Master forge (enraged): slam, two thrusts, cleave, fire wave, quake. Every hit is shown 0.26-0.34 s ahead; the string is longer than a dash chain.
    master: { seq: "atk-master", rng: [0, 330], cd: 7, w: 3, can: b => b.nb && b.nb.wpn === "fused", hit: { r: 58, dmg: 1.0 },
      stages: (b, a) => { const m = a.spd, S = (d, o) => Object.assign({ d: d * m }, o); return [
        { f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .3, tell: 1, face: 1, ev: "m1Aim" }, S(.12, { f: 2, ev: "m1" }),
        S(.26, { f: 3, ev: "mLane" }), S(.12, { f: 4, live: 1, ev: "thrust" }), S(.26, { f: 3, ev: "mLane" }), S(.12, { f: 4, live: 1, ev: "thrust" }),
        S(.3, { f: 3, ev: "m4Aim" }), S(.14, { f: 2, ev: "m4" }), S(.3, { f: 3, ev: "m5Aim" }), S(.14, { f: 4, ev: "m5" }), S(.34, { f: 3, ev: "m6Aim" }), S(.14, { f: 2, ev: "m6" }), { f: 5, d: 1.2, rec: 1 }] },
      m1Aim: (b, a) => { const p = groundFront(b, a); bmark(b, p.x, p.y, 84, .3 / a.spd * a.tellK) },
      m1: (b, a) => { const p = groundFront(b, a); shake(.5); snd("boss-slam"); areaHit(b, p.x, p.y, 76, 1.2); nbTrail(b, p.x, p.y); bwave(b, p.x, p.y, "fx-ring", { sp: 300, low: 1 }) },
      mLane: (b, a) => { aimLane(b, a, 200, ahead(.15, .7)); telegraph(b, { shape: "line", x: b.x, y: b.y - 10, ang: a.ang, len: 200, w: (b.r + 16) * 2, t: .26, snd: 0, glint: 0 }) },
      thrust: (b, a) => { a.hit = 0; moveEnt(b, Math.cos(a.ang) * 60, Math.sin(a.ang) * 60); nbTrail(b, b.x, b.y); snd("swing", { rate: 1.1 }) },
      m4Aim: b => { b.face = BT.x < b.x ? -1 : 1; telegraph(b, { shape: "cone", x: b.x, y: b.y, ang: b.face > 0 ? 0 : Math.PI, half: 1.744, r: 175, t: .3, snd: 0, glint: 0 }) },
      m4: b => { snd("swing-heavy", { rate: .7 }); shake(.35); arcHit(b, 175, Math.PI * .555, 1.2); nbTrail(b, b.x + b.face * 110, b.y) },
      m5Aim: (b, a) => { b.face = BT.x < b.x ? -1 : 1; for (const s of waveTg(b, a, [-.3, 0, .3])) telegraph(b, Object.assign(s, { t: .3, snd: 0, glint: 0 })) }, m5: (b, a) => forgeWave(b, a, [-.3, 0, .3]),
      m6Aim: b => telegraph(b, { x: b.x, y: b.y, r: 130, t: .34, snd: 0, glint: 0 }),
      m6: b => { shake(.7); snd("boss-slam", { rate: .7 }); bImpact(b, b.x, b.y, 1.4); areaHit(b, b.x, b.y, 122, 1.5); bwave(b, b.x, b.y, "fx-ring", { sp: 320, low: 1 }); nbTrail(b, b.x, b.y) } }
  }
};

/* ---------- Storm Stag: LIGHTNING RODS ----------
   Its hooves and antlers leave glowing marks on the ground (charge trails, stomp rings, leap landings): the rods. When it
   bellows, every rod flashes white for 0.6 s, then lightning strikes them all at once: read the floor and stand where no rod
   is. If the Stag itself stands within 2 tiles of a rod when the lightning comes, the lightning hits the Stag: it is stunned 2.4 s.
   Lightning lanes (the core move): three parallel lanes (a + or an X from phase 2) flash 0.9 s and strike; stand in a gap.
   Charge into antler swipe: a charge (1-3 in a row) that turns and swipes where you dash to. Stomp: a low ring (jump it).
   Phase 2: thunder cross, yellow or blue bellow (a cone in front, or a ring all round), lightning leap (four bolts crawl out of
   the landing 0.6 s later) and hoof-print mines (the charge trail discharges 0.8 s after it passes).
   Phase 3 / enraged: SUPERCELL. Rain, a new rod near a player every second, a bellow every 3 s, the lightning also chains from
   rod to rod, gusts shove you sideways. Antler charge-up: it stands still gathering sparks for 2 s (punish it: 5 % of its HP
   interrupts) and if it finishes, every step leaves a lightning trail for 20 s. */
const stagSt = b => nbs(b, () => ({ marks: [], bellT: 3, rainT: 1, chain: null, cell: 0 }));
function addMark(b, x, y, pc) { const n = stagSt(b); if (!walkable(x, y)) return; n.marks.push({ x, y, t: 0, c: -1, pc: pc ?? -1 }); const max = n.cell > 0 ? 30 : b.enraged ? 22 : 14; while (n.marks.length > max) n.marks.shift() } // pc: a hoof print that discharges that many s later
function stagTick(b, dt) {
  const n = stagSt(b);
  for (let i = n.marks.length - 1; i >= 0; i--) { const m = n.marks[i]; m.t += dt;
    if (m.pc > 0 && (m.pc -= dt) <= 0) { m.pc = -1; m.c = .4; telegraph(b, { x: m.x, y: m.y, r: 46, t: .4, snd: 0, glint: 0 }) } // a print flashes, then discharges
    if (m.c >= 0 && (m.c -= dt) <= 0) { n.marks.splice(i, 1); boltAt(b, m.x, m.y) } }
  if (n.chain && (n.chain.t -= dt) <= 0) n.chain = null;
  if (n.cell > 0) { if ((n.cell -= dt) <= 0) popText(b.x, b.y - b.h - 30, "THE STORM PASSES", "#bfe6ff", true); else if (dist(b.x, b.y, n.cx ?? -999, n.cy ?? -999) > 90) { n.cx = b.x; n.cy = b.y; addMark(b, b.x, b.y, .8) } } // charged: a lightning trail
  if (!b.enraged || b.mode === "phase") return;
  if ((n.rainT -= dt) <= 0) { n.rainT = 1; const f = anyFighter(b), q = spotNear(f.x, f.y, 40, 220); if (q) addMark(b, q.x, q.y) }
  // Supercell gusts: the rain leans for 0.7 s, then the wind shoves you sideways for 1.4 s (into the marks, if you let it).
  if ((n.gustT = (n.gustT ?? 3) - dt) <= 0) { n.gustT = rand(5, 7); n.gust = { ang: pick([0, Math.PI]) + rand(-.35, .35), w: .7, t: 2.1 }; popText(P.x, P.y - 70, Math.cos(n.gust.ang) > 0 ? "GUST >>" : "<< GUST", "#bfe6ff", true); snd("dash", { rate: .4, vol: .6 }) }
  if (n.gust) { const g = n.gust; g.w -= dt; if ((g.t -= dt) <= 0) n.gust = null; else if (g.w <= 0 && !P.dead && P.z <= 0 && P.dash <= 0) moveEnt(P, Math.cos(g.ang) * 120 * dt, Math.sin(g.ang) * 120 * dt) }
  if (!b.follow && !b.act && b.mode === "idle" && (n.bellT -= dt) <= 0) { n.bellT = 3; if (n.marks.length >= 3) { b.nextK = "bellow"; b.cd = Math.min(b.cd, .1) } }
}
function boltAt(b, x, y) {
  bfx(b, "fx-strike", x, y, { ms: 70, s: 1.6 }); glow(x, y - 30, 60, "rgba(190,230,255,.9)", .2); areaHit(b, x, y, 38, 1); // 38 + 8 = the 46 px ring it showed
  if (b.state === "fight" && !b.inv && !b.hide && b.mode !== "phase" && !(b.stagger > 0) && edist(x, y, b.x, b.y) < 70) { // the Stag stood on a rod: its own lightning stuns it
    b.stagger = 2.4; if (b.act) endAct(b, true); if (window.NET) NET.stg(b, 2.4); popText(b.x, b.y - b.h - 20, "SHOCKED!", "#bfe6ff", true); snd("boss-slam", { rate: .8 }); shake(.4); burst(b.x, b.y - b.h * .5, 16, ["#bfe6ff", "#ffffff"], 260, .5, 5) }
}
function thunderAll(b) {
  const n = stagSt(b), L = n.marks.slice(); snd("boss-roar", { rate: 1.2, vol: .7 }); shake(.4);
  L.forEach((m, i) => { m.c = .6 + i * .015; telegraph(b, { x: m.x, y: m.y, r: 46, t: m.c, snd: i ? 0 : 1, glint: 0 }) });
  bq(b, .6, () => { snd("charged-slash", { rate: .6 }); snd("ice-shatter", { rate: 1.6, vol: .6 }); shake(.6);
    if (b.enraged && L.length > 1) { n.chain = { pts: L.map(m => [m.x, m.y]), t: .35 }; if (!P.dead) for (let i = 1; i < L.length; i++) if (segDist(P.x, P.y, L[i - 1].x, L[i - 1].y, L[i].x, L[i].y) < 18) { hurtPlayer(b.atk * .8, { x: P.x, y: P.y, noJump: 1 }, "unparryable"); break } } });
}
function thunderCross(b) {
  const x0 = BT.x, y0 = BT.y, d = Math.random() < .5 ? 0 : Math.PI / 4, n = stagSt(b); snd("charged-slash", { rate: 1.4, vol: .5 });
  const pts = [[x0, y0]]; for (let k = 0; k < 4; k++) for (const r of [90, 180]) { const q = d + k * Math.PI / 2; pts.push([x0 + Math.cos(q) * r, y0 + Math.sin(q) * r * .75]) }
  pts.forEach(([x, y], i) => { if (!walkable(x, y)) return; n.marks.push({ x, y, t: 0, c: .9 + (i ? .05 : 0), pc: -1 }); telegraph(b, { x, y, r: 46, t: .9 + (i ? .05 : 0), snd: i ? 0 : 1, glint: i ? 0 : 1 }) });
}
// Lightning lanes: kind 0 = three parallel lanes along q (two gaps between), 1 = a +, 2 = an X, all through c.
function nbLanes(c, q, kind, col) {
  const mk = (ang, off) => ({ shape: "line", x: c.x - Math.cos(ang) * 340 - Math.sin(ang) * off, y: c.y - Math.sin(ang) * 340 + Math.cos(ang) * off, ang, len: 680, w: 40, col });
  return kind === 0 ? [-104, 0, 104].map(o => mk(q, o)) : kind === 1 ? [mk(q, 0), mk(q + Math.PI / 2, 0)] : [mk(q + Math.PI / 4, 0), mk(q - Math.PI / 4, 0)];
}
// The lanes strike (live 0.3 s). Enraged: a second set, turned 90 degrees, 0.35 s later and shown 0.55 s.
function nbBolts(b, L, second) {
  snd("charged-slash", { rate: .7 }); shake(.45);
  for (const l of L) { const x1 = l.x + Math.cos(l.ang) * l.len, y1 = l.y + Math.sin(l.ang) * l.len, k = Math.round(l.len / 90);
    for (let i = 0; i <= k; i++) bq(b, i * .02, () => bfx(b, "fx-strike", lerp(l.x, x1, i / k), lerp(l.y, y1, i / k), { ms: 55, s: 1.2 }));
    nbSeg(b, l.x, l.y, x1, y1, l.w / 2, 1.0, .3); addMark(b, x1, y1) }
  if (b.enraged && !second && L.length) bq(b, .35, () => { const c = ahead(.3, .8), ls = nbLanes(c, L[0].ang + Math.PI / 2, L.length > 2 ? 0 : 1, "160,210,255"); for (const s of ls) telegraph(b, Object.assign({ t: .55, snd: 0, glint: 0 }, s)); bq(b, .55, () => nbBolts(b, ls, true)) });
}
function nbLeapSpot(b) { let q = null, bd = 170; for (const m of stagSt(b).marks) { const d = dist(m.x, m.y, BT.x, BT.y); if (d < bd) { bd = d; q = m } } const x = q ? q.x : BT.x, y = q ? q.y : BT.y; return walkable(x, y) ? { x, y } : { x: b.x, y: b.y } } // onto the rod nearest the hero, else the hero
function nbLand(b) { // the leap lands: a hit, then four bolts crawl out of the landing along shown lines (0.6 s later)
  shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, 72, 1.2); bfx(b, "fx-strike", b.x, b.y, { ms: 60, s: 1.6 });
  const x = b.x, y = b.y, q0 = rand(0, 1.57);
  for (let k = 0; k < 4; k++) { const q = q0 + k * 1.571; addMark(b, x + Math.cos(q) * 100, y + Math.sin(q) * 70); telegraph(b, { shape: "line", x, y, ang: q, len: 300, w: 38, t: .6, snd: k ? 0 : 1, glint: 0 });
    bq(b, .6, () => bline(b, x, y, q, "fx-bolt", { sp: 300, len: 38, life: 1, dmg: b.atk * .9, cols: ["#bfe6ff", "#ffffff"], fill: "rgba(190,230,255,.7)" })) }
}
function stagRun(b, a, dt) {
  const r = runStep(b, a, dt, 700, 1.1, ["#b8e0ff", "#d8f0c8"]); if (r === "parry") return endAct(b, true);
  if (dist(b.x, b.y, a.lx, a.ly) > 80) { addMark(b, b.x, b.y, b.phase > 1 ? .8 : undefined); a.lx = b.x; a.ly = b.y } // the charge leaves a trail of marks (from phase 2 they are mines: hoof prints that discharge 0.8 s later)
  if (r === "wall") { shake(.3); jumpStage(b, a, 3) }
}
function nbGather(b, a, dt) { // the charge-up: sparks gather; 5 % of its HP in damage interrupts it
  a.h0 ??= b.hp; const q = rand(0, 6.283); part({ x: b.x + Math.cos(q) * 60, y: b.y - b.h * .8 + Math.sin(q) * 30, vx: -Math.cos(q) * 90, vy: -Math.sin(q) * 45, life: .35, size: 4, col: pick(["#bfe6ff", "#ffffff"]), add: 1 });
  if ((a.gt = (a.gt || 0) - dt) <= 0) { a.gt = .35; ring(b.x, b.y - b.h * .8, 80, 8, "#bfe6ff", .35, 3) }
  if (a.h0 - b.hp > b.mhp * .05) { popText(b.x, b.y - b.h - 20, "INTERRUPTED!", "#ffe27a", true); snd("boss-slam", { rate: .8, vol: .7 }); b.stagger = 2.2; if (window.NET) NET.stg(b, 2.2); endAct(b, true) }
}
function stagGround(b) {
  const n = b.nb; if (!n) return;
  for (const m of n.marks) {
    const i = m.c >= 0 ? 3 : m.t < .12 ? 0 : 1 + Math.floor(T * 5) % 2;
    if (!fitFx(b.id, "fx-mark", i, m.x, m.y, 92)) { cx.strokeStyle = m.c >= 0 ? "#ffffff" : "rgba(120,200,255,.85)"; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(m.x, m.y, 40, 24, 0, 0, 6.283); cx.stroke() }
    if (m.c >= 0) { cx.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(T * 40)})`; cx.beginPath(); cx.ellipse(m.x, m.y, 46, 28, 0, 0, 6.283); cx.fill() } // about to strike
  }
  if (n.cell > 0) { cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(b.x, b.y - b.h * .5, 120 + Math.sin(T * 14) * 10, "rgba(160,215,255,.3)"); cx.restore() } // charged: it crackles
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
  scale: 2, r: 52, h: 150, /* true-pixel art (tools/bosses/grid-stag.json) */ wcol: "rgba(170,220,255,.9)", hw: 38, hh: 14, spd: 95, phases: [.66, .33], pace: 1.2, idle: [.9, .7, .45], poise: .12,
  ms: { dormant: 700, idle: 200, move: 120 }, enrageSeq: "atk-supercell", punish: ["jab", "stomp"],
  always: (b, dt) => stagTick(b, dt), ground: stagGround, overlay: stagOverlay,
  onEnrage: () => toastMsg("A supercell breaks over the meadow!"),
  atk: {
    // Lightning lanes: it tosses its head and three lanes (a + or an X from phase 2) flash for 0.9 s, tracking you until 0.2 s before the strike (live 0.3 s). Stand in a gap. Co-op: a second set on another player.
    lanes: { seq: "atk-lanes", eseq: "atk-ebellow", rng: [0, 9999], cd: 4, w: 4, stages: (b, a) => { a.kind = b.phase > 1 && Math.random() < .5 ? 1 + (Math.random() < .5 ? 1 : 0) : 0; return stdA(b, a, .4, .85, .15, .3, .9) },
      tg: (b, a) => { const L = nbLanes(ahead(.3, .8), aimAt(a, () => angTo(b.x, b.y)), a.kind, "160,210,255"), o = coop(b) > 0 ? fighters(b).find(p => p !== tgtOf(b)) : null; if (o) L.push(...nbLanes({ x: o.x + (o.vx || 0) * .3, y: o.y + (o.vy || 0) * .3 }, Math.atan2(o.y - b.y, o.x - b.x), a.kind, "160,210,255")); return L },
      tell: () => snd("boss-roar", { rate: 1.5, vol: .35 }), strike: (b, a) => nbBolts(b, (a.tgH || []).map(h => ({ x: h.x, y: h.y, ang: h.ang, len: h.len, w: h.w }))) },
    // Charge into antler swipe: 1-3 charges in a row (each with its own lane); then a sharp turn and a swipe where you dashed to.
    charge: { seq: "atk-charge", eseq: "atk-echarge", rng: [0, 800], cd: 3.2, w: 3, reps: [1, 2, 3],
      stages: () => [{ f: 0, d: .3, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .35, tell: 1, face: 1, ev: "aim" }, { f: [2, 3], cyc: .08, d: 1.0, ev: "strike", tick: stagRun }, { f: 1, d: .45, tell: 1, face: 1, ev: "reaim", to: 2 }, { f: 1, d: .4, tell: 1, face: 1, ev: "swipeAim" }, { f: 2, d: .12, live: 1, ev: "swipe" }, { f: 3, d: .12, live: 1 }, { f: 5, d: .8, rec: 1 }],
      tell: () => snd("boss-roar", { rate: 1.5, vol: .35 }), aim: (b, a) => { aimLane(b, a, 620); a.lx = b.x; a.ly = b.y }, strike: () => snd("dash", { rate: .7 }),
      reaim: (b, a) => { a.n = (a.n || 0) + 1; if (a.n < nPh(b, a.def.reps)) { aimLane(b, a, 620); a.lx = b.x; a.ly = b.y; a.loop = 1; a.stages[a.si].to = 2 } else jumpStage(b, a, Math.random() < (b.phase > 1 ? .85 : .6) ? 4 : 7) },
      swipeAim: (b, a) => { const q0 = Math.atan2(tgtOf(b).y - b.y, tgtOf(b).x - b.x); a.sa = q0; b.face = Math.cos(q0) < 0 ? -1 : 1; snd("boss-tell", { rate: 1.2 });
        telegraph(b, { shape: "cone", x: b.x, y: b.y, ang: q0, half: .95, r: 170, t: .4, snd: 0, glint: 0, at: h => { if (h.life - h.t > .18) { h.x = b.x; h.y = b.y; const t = tgtOf(b); h.ang = Math.atan2(t.y - b.y, t.x - b.x); a.sa = h.ang } } }) }, // tracks until 0.18 s before the swipe
      swipe: (b, a) => { snd("swing-heavy", { rate: .9 }); shake(.35); b.face = Math.cos(a.sa) < 0 ? -1 : 1; nbCone(b, b.x, b.y, a.sa, .95, 170, 1.1) } },
    // Quick antler jab: fast, short, aimed where you are (the dodge-punish move).
    jab: { seq: "atk-stomp", rng: [0, 260], cd: 2.5, w: 2, quick: 1, held: 0, stages: () => [{ f: 0, d: .34, tell: 1, face: 1, ev: "tell" }, { f: 2, d: .12, live: 1, ev: "strike" }, { f: 3, d: .12, live: 1 }, { f: [4, 5], d: .7, rec: 1 }],
      tg: (b, a) => ({ shape: "cone", x: b.x, y: b.y, ang: aimAt(a, () => angTo(b.x, b.y)), half: .5, r: 180 }), strike: (b, a) => { snd("swing", { rate: .9 }); const q = aimAt(a, () => angTo(b.x, b.y)); b.face = Math.cos(q) < 0 ? -1 : 1; nbCone(b, b.x, b.y, q, .5, 180, .9) } },
    stomp: { seq: "atk-stomp", t: [.4, .35, .15, .15, .85], rng: [0, 230], cd: 2.8, w: 3, tell: (b, a) => tele(b, a, b.x, b.y, 90),
      strike: b => { shake(.5); snd("boss-slam"); areaHit(b, b.x, b.y, 82, 1.1); bImpact(b, b.x, b.y, 1.2, ["#9ad8ff", "#5a6a8a", "#e8f4ff"]); ring(b.x, b.y - 10, 20, 140, "#9ad8ff", .4, 6); bfx(b, "fx-stomp", b.x, b.y, { ms: 60, s: 1.6 });
        bwave(b, b.x, b.y, "fx-stomp", { sp: 300, low: 1, dmg: b.atk * .8, col: "rgba(170,220,255,.9)" }); if (b.phase > 1) bq(b, .3, () => { snd("boss-slam", { rate: 1.3 }); bwave(b, b.x, b.y, "fx-stomp", { sp: 260, low: 1, dmg: b.atk * .7, col: "rgba(170,220,255,.9)" }) });
        const k = nPh(b, [6, 7, 8]), q0 = rand(0, 6.283); for (let i = 0; i < k; i++) { const q = q0 + i / k * 6.283; addMark(b, b.x + Math.cos(q) * 140, b.y + Math.sin(q) * 95) } } },
    bellow: { seq: "atk-bellow", eseq: "atk-ebellow", t: [.45, .45, .25, .2, .9], rng: [0, 9999], cd: 5, w: 3, can: b => !!b.nb && b.nb.marks.length >= 3, strike: b => thunderAll(b) }, // the rods flash white for 0.6 s (thunderAll)
    // Yellow or blue bellow (phase 2): the same wind-up, two answers. Yellow antlers: a cone in front (get behind it). Blue antlers: a ring all round (get away).
    roar: { seq: "atk-bellow", eseq: "atk-ebellow", ph: 2, rng: [0, 420], cd: 5, w: 3, stages: (b, a) => { a.blue = Math.random() < .5; return stdA(b, a, .45, .5, .15, .3, 1.0) },
      tell: (b, a) => { glow(b.x + b.face * 24, b.y - b.h * .85, 80, a.blue ? "rgba(110,170,255,.9)" : "rgba(255,220,90,.9)", .9); snd("boss-roar", { rate: a.blue ? 1.7 : 1.3, vol: .4 }) }, // the antlers glow blue or yellow
      tg: (b, a) => a.blue ? { x: b.x, y: b.y, r: 250, col: "110,170,255" } : { shape: "cone", x: b.x, y: b.y, ang: aimAt(a, () => angTo(b.x, b.y)), half: .62, r: 400, col: "255,215,80" },
      strike: (b, a) => { const h = a.tgH && a.tgH[0]; snd("charged-slash", { rate: .7 }); shake(.5); if (a.blue) { areaHit(b, b.x, b.y, 242, 1.1); ring(b.x, b.y - 10, 20, 250, "#7ab0ff", .4, 8); bfx(b, "fx-stomp", b.x, b.y, { ms: 60, s: 3 }) } else { const q = h ? h.ang : angTo(b.x, b.y); b.face = Math.cos(q) < 0 ? -1 : 1; nbCone(b, b.x, b.y, q, .62, 400, 1.1, .25); for (let i = 0; i < 6; i++) bq(b, i * .03, () => bfx(b, "fx-strike", b.x + Math.cos(q) * (80 + i * 60), b.y + Math.sin(q) * (80 + i * 60) * .6, { ms: 55, s: 1.2 })) } } },
    // Thunder cross (phase 2): marks snap into a + or an X on you and strike 0.9 s later; step between the arms.
    cross: { seq: "atk-bellow", eseq: "atk-ebellow", ph: 2, t: [.4, .35, .2, .2, .8], rng: [0, 9999], cd: 6, w: 2, multi: 1, strike: b => thunderCross(b) },
    // Lightning leap (phase 2): onto the rod nearest the hero (or the hero); four bolts crawl out of the landing 0.6 s later along shown lines.
    leap: { seq: "atk-leap", ph: 2, stages: () => leapSt(.55), rng: [120, 650], cd: 5, w: 2,
      tg: b => { const q = nbLeapSpot(b); return { x: q.x, y: q.y, r: 80, more: .55 } }, // the landing follows you until 0.2 s before the jump
      strike: (b, a) => { const h = a.tgH && a.tgH[0], q = h ? { x: h.x, y: h.y } : nbLeapSpot(b); snd("jump", { rate: .7 }); bjump(b, q.x, q.y, .55, 150, () => nbLand(b), true) } },
    // Antler charge-up (phase 3): stands still gathering sparks for 2 s. 5 % of its HP in damage interrupts it (stunned); if it finishes, every step leaves a lightning trail for 20 s.
    gather: { seq: "atk-gather", eseq: "atk-gather", ph: 3, rng: [0, 9999], cd: 14, w: 2, can: b => !(stagSt(b).cell > 0),
      stages: (b, a) => [{ f: 0, d: .4, tell: 1, face: 1, ev: "tell" }, { f: [0, 1], cyc: .12, d: 2.0 * a.spd, ev: "gatherGo", tick: nbGather }, { f: 2, d: .3, ev: "cellOn" }, { f: 5, d: 1.0, rec: 1 }],
      tell: b => { popText(b.x, b.y - b.h - 30, "GATHERING THE STORM!", "#bfe6ff", true); snd("boss-roar", { rate: 1.6, vol: .5 }) }, gatherGo: () => snd("charge-full", { rate: .8 }),
      cellOn: b => { stagSt(b).cell = 20; popText(b.x, b.y - b.h - 30, "SUPERCELL!", "#bfe6ff", true); snd("charged-slash", { rate: .6 }); shake(.5); ring(b.x, b.y - 10, 20, 260, "#bfe6ff", .5, 8) } }
  }
};

/* ---------- Sand Pharaoh: TWO KINDS OF COVER (and living coffins) ----------
   His three coffins fly around the arena and attack on their own: each one glides over a player, rises and shakes (it follows
   you until 0.25 s before it slams), then slams down. Gold sun beams are blocked by coffins (hide behind one); purple curse
   skulls fly straight through them (leave cover). He curses (each bolt slows you more; three stacks is a heavy slow), binds you
   in linen (a bandage arm along a lane: mash to break; it hurts while it holds) and, from phase 2, rains sand on you in rings,
   sweeps the arena with a sun beam, and opens small sun disks that each fire a cross of beams in turn.
   Enraged: COFFIN GHOSTS. Two coffins burst open and a ghost rises from each, with its own HP, and fights beside him. Then three
   coffins open, each with a Pharaoh (decoys): the real one has a gold glint on his crown and casts twice as often; the fakes die
   in one hit and burst into skulls. And a wall of sand sweeps the arena with one gap (its mouth); locusts fly out of the mouth. */
const pharSt = b => nbs(b, () => { const cof = ["a", "b", "c"].map((k, i) => ({ k, i, x: b.x + Math.cos(i * 2.094) * 170, y: b.y + Math.sin(i * 2.094) * 110, z: 40, st: "hover", t: 0, cd: 1.5 + i * 1.2, r: 30, draw: drawCoffin })); b.props = cof.slice(); return { cof, curse: 0, curseT: 0, dk: null, dn: 0, fc: 0, fk: 1.7, gl: 0 } });
function slamAt(b, c, f, tell) { const ok = walkable(f.x, f.y); Object.assign(c, { st: "move", t: 0, sx: c.x, sy: c.y, sz: c.z, tx: ok ? f.x : c.x, ty: ok ? f.y : c.y, tell, tgt: f, mk: null }) }
function coffinTick(b, c, dt) {
  c.t += dt; const sp = b.enraged ? 1.6 : 1 + .2 * (b.phase - 1) + .15 * coop(b);
  if (c.st === "hover") { const q = T * .6 + c.i * 2.094, f = 1 - Math.exp(-2 * dt); c.x = lerp(c.x, b.x + Math.cos(q) * 190, f); c.y = lerp(c.y, b.y + Math.sin(q) * 120, f); c.z = lerp(c.z, 40 + Math.sin(T * 2 + c.i) * 8, 1 - Math.exp(-4 * dt));
    if ((c.cd -= dt * sp) <= 0 && b.mode !== "phase") slamAt(b, c, anyFighter(b), .55) }
  else if (c.st === "move") { const g = c.tgt; if (g && walkable(g.x, g.y)) { c.tx = g.x; c.ty = g.y } const k = Math.min(1, c.t / .45); c.x = lerp(c.sx, c.tx, k); c.y = lerp(c.sy, c.ty, k); c.z = lerp(c.sz, 120, k); if (k >= 1) { c.st = "tell"; c.t = 0; c.mk = bmark(b, c.tx, c.ty, 64, c.tell, null, "rgba(255,90,90,.5)"); snd("boss-tell", { rate: 1.4, vol: .4 }) } } // it follows its target while it flies
  else if (c.st === "tell") { c.z = 120;
    if (c.tgt && c.t < c.tell - .25) { const g = c.tgt, d = dist(c.x, c.y, g.x, g.y), s = Math.min(d, 380 * dt); if (d > 1) { const nx = c.x + (g.x - c.x) / d * s, ny = c.y + (g.y - c.y) / d * s; if (walkable(nx, ny)) { c.x = nx; c.y = ny } } c.tx = c.x; c.ty = c.y; if (c.mk) { c.mk.x = c.x; c.mk.y = c.y } } // keeps tracking until 0.25 s before the slam
    if (c.t >= c.tell) { c.st = "air"; c.t = 0 } }
  else if (c.st === "air") { c.z = Math.max(0, 120 * (1 - c.t / .12)); if (c.t >= .12) { c.st = "lie"; c.t = 0; c.z = 0; shake(.45); snd("boss-slam", { rate: 1.2 }); areaHit(b, c.x, c.y, 56, 1.2); bfx(b, "fx-dust", c.x, c.y - 10, { ms: 60, ground: true, s: .5 }) } } // 56 + 8 = the 64 px mark
  else if (c.st === "lie") { if (c.t >= .9) { c.st = "rise"; c.t = 0 } }
  else if (c.st === "rise") { c.z = 40 * c.t / .4; if (c.t >= .4) { c.st = "hover"; c.t = 0; c.cd = rand(2, 3.2) } }
}
function drawCoffin(b, c) {
  if (c.gone) return; const fr = c.st === "lie" ? (c.t < .12 ? 3 : 4) : c.st === "rise" ? 5 : c.st === "tell" || c.st === "air" ? 1 : 0, sh = c.st === "tell" ? rand(-3, 3) : 0;
  shadow(c.x, c.y, 30 * (1 - Math.min(.5, c.z / 300)), .3);
  if (!drawBFrame("pharaoh", "cof-" + c.k, fr, c.x + sh, c.y - c.z, BCFG.pharaoh.scale * seqK("pharaoh", "cof-" + c.k) * .8, 1, { tint: c.st === "tell" && Math.floor(T * 12) % 2 ? "#ffffff" : null, tintA: .5 })) { cx.fillStyle = ["#d8a83a", "#4a3a3a", "#3a8a7a"][c.i]; cx.fillRect(c.x - 20 + sh, c.y - c.z - 70, 40, 70) }
}
function curseHero(b) { const n = b.nb; n.curse = Math.min(3, n.curse + 1); n.curseT = 4; popText(P.x, P.y - 90, n.curse >= 3 ? "HEAVY CURSE!" : "CURSED x" + n.curse, "#c58bff", true); snd("magic-cast", { rate: .6, vol: .6 }) }
function bindHero(b) {
  if (P.pin || P.dead) return; popText(P.x, P.y - 90, "BOUND!", "#f2e6c8", true);
  pinHero(b, { dur: 1.4, need: 6, hold: (s, dt) => { if ((s.tk = (s.tk ?? .45) - dt) <= 0) { s.tk = .5; hurtPlayer(b.atk * .15, { x: b.x, y: b.y, noJump: 1 }, "unparryable") } }, done: () => { holdHit(b, 1.1); tossHero(angP(b.x, b.y), 90, 200) } }); // the linen cuts while it holds
  bfx(b, "fx-binding", P.x, P.y - 30, { loop: 1, life: 1.4, ms: 90, s: .5, frame: e => P.pin ? Math.floor(e.t * 10) % 4 : 4 + Math.min(1, Math.floor(e.t * 10) % 2), follow: e => { e.x = P.x; e.y = P.y - 30; if (!P.pin && !e.rel) { e.rel = 1; e.life = e.t + .2 } } });
}
// Hourglass (phase 2): sand crashes down on you (the disc tracks you until 0.2 s before), then in a ring round that spot: step out, then step back in.
function hourglass(b, x, y) {
  const r0 = 95, r1 = 240; snd("boss-slam", { rate: 1.3, vol: .6 }); shake(.35); areaHit(b, x, y, r0 - 8, 1); bfx(b, "fx-pillar", x, y, { ms: 80, s: 2 }); burst(x, y - 10, 18, ["#f1d3a0", "#d9b07a", "#ffffff"], 240, .5, 6);
  telegraph(b, { shape: "ring", x, y, r0, r: r1, t: .9, snd: 0 });
  bq(b, .9, () => { shake(.4); snd("boss-slam", { rate: 1.1, vol: .6 }); linger(b, .25, () => { const d = edist(x, y, P.x, P.y); if (!P.dead && P.z < 30 && d > r0 && d < r1) return hurtPlayer(b.atk, { x, y, noJump: 1 }, "area") });
    for (let i = 0; i < 24; i++) { const q = i / 24 * 6.283, rr = rand(r0, r1); burst(x + Math.cos(q) * rr, y + Math.sin(q) * rr * .6 - 10, 2, ["#f1d3a0", "#d9b07a"], 160, .4, 5) } });
}
// Sun beam: hurts along a ray from the Pharaoh, unless a coffin stands between.
const beamBlocked = (b, x, y) => b.nb.cof.some(c => !c.gone && c.z < 60 && dist(b.x, b.y, c.x, c.y) < dist(b.x, b.y, x, y) && segDist(c.x, c.y, b.x, b.y, x, y) < 32);
const nbRay = (b, ox, oy, ang, L) => { for (const c of b.nb.cof) if (!c.gone && c.z < 60) { const d = dist(ox, oy, c.x, c.y); if (d < L && segDist(c.x, c.y, ox, oy, ox + Math.cos(ang) * d, oy + Math.sin(ang) * d) < 32) L = d } return L }; // a beam stops at a coffin
function sunTick(b, a, dt) {
  const k = clamp(a.st / (2.2 / a.spd), 0, 1); a.ang = lerp(a.a0, a.a1, k); a.on = 1;
  if ((a.tk = (a.tk || 0) - dt) <= 0 && !P.dead) { const d = dist(b.x, b.y, P.x, P.y), g = Math.atan2(P.y - b.y, P.x - b.x);
    if (d < 820 && Math.cos(angDiff(g, a.ang)) > 0 && Math.abs(Math.sin(angDiff(g, a.ang))) * d < 24 && !beamBlocked(b, P.x, P.y)) { a.tk = .35; hurtPlayer(b.atk * .8, { x: P.x, y: P.y, noJump: 1 }, "unparryable") } }
}
// Sun disks (phase 2): small disks orbit him; in turn each stops, opens its eye (0.62 s) and fires a 4-way cross beam (live 0.3 s). Coffins block the beams.
function nbDiskPos(b, d) { const q = d.q0 + (b.phase > 2 ? -1 : 1) * T * 1.3; d.x = b.x + Math.cos(q) * 170; d.y = b.y + Math.sin(q) * 100 }
function nbDiskLines(b, d) { const r = d.i % 2 ? Math.PI / 4 : 0; return [0, 1, 2, 3].map(k => { const ang = r + k * Math.PI / 2; return { ang, L: nbRay(b, d.x, d.y, ang, 640) } }) }
function nbDiskPipe(b, a) { // each stage: the disk before this one fires while the next one opens its eye
  const n = b.nb; a.dn++; const f = n.dk && n.dk[a.dn - 1], o = n.dk && n.dk[a.dn];
  if (f) { f.fireUntil = T + .3; f.lines = nbDiskLines(b, f); snd("fire-breath", { rate: .8, vol: .7 }); shake(.3); for (const l of f.lines) nbSeg(b, f.x, f.y, f.x + Math.cos(l.ang) * l.L, f.y + Math.sin(l.ang) * l.L, 17, .9, .3) }
  if (o) { o.fz = true; o.eye = T; snd("boss-tell", { rate: 1.1, vol: .5 }); for (const l of nbDiskLines(b, o)) telegraph(b, { shape: "line", x: o.x, y: o.y, ang: l.ang, len: l.L, w: 34, t: .6, col: "255,215,120", snd: 0, glint: 0 }) }
}
function pharTick(b, dt) {
  const n = pharSt(b); for (const c of n.cof) if (!c.gone) coffinTick(b, c, dt);
  if (n.curse > 0) { P.mud = Math.min(P.mud, [1, .85, .7, .45][n.curse]); if (Math.random() < .3) part({ x: P.x + rand(-12, 12), y: P.y - rand(10, 50), vy: -40, life: .5, size: 4, col: "#b070ff", add: 1 }); if ((n.curseT -= dt) <= 0) n.curse = 0 }
  if (n.dk) { for (const d of n.dk) if (!d.fz) nbDiskPos(b, d); if (!(b.act && b.act.k === "disks") && n.dk.every(d => T > (d.fireUntil ?? 0))) n.dk = null }
  const fk = myFoes(b, "pfake").length;
  if (fk) { if ((n.gl -= dt) <= 0) { n.gl = .9; b.glint = .12 } // the real Pharaoh's crown glints; the fakes never do
    if (!b.follow && !b.act && b.mode === "idle" && (n.fk -= dt) <= 0) { n.fk = 1.7; b.nextK = "curse"; b.cd = Math.min(b.cd, .1) } } // and he casts twice as often
}
function pharOverlay(b) {
  const n = b.nb, a = b.act; if (n && n.dk) for (const d of n.dk) { // sun disks: gold, one eye
    const x = d.x, y = d.y - 70;
    if (d.fireUntil) { if (T < d.fireUntil && d.lines) { cx.save(); cx.lineCap = "round"; for (const l of d.lines) { const ex = d.x + Math.cos(l.ang) * l.L, ey = d.y + Math.sin(l.ang) * l.L; cx.strokeStyle = "rgba(255,200,90,.45)"; cx.lineWidth = 36; cx.beginPath(); cx.moveTo(d.x, d.y); cx.lineTo(ex, ey); cx.stroke(); cx.strokeStyle = "rgba(255,236,170,.9)"; cx.lineWidth = 16; cx.stroke(); cx.strokeStyle = "#ffffff"; cx.lineWidth = 5; cx.stroke() } cx.restore() } continue } // fired: only the beams remain
    const open = d.fz && T - d.eye > .25;
    if (bFrame("pharaoh", "fx-disk", 0) && drawBFrame("pharaoh", "fx-disk", d.fz ? Math.min(bCount("pharaoh", "fx-disk") - 1, Math.floor((T - d.eye) / .12)) : 0, x, y, 2, 1)) continue;
    cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(x, y, 46, "rgba(255,210,100,.35)"); cx.restore();
    cx.fillStyle = "#d8a83a"; cx.beginPath(); cx.arc(x, y, 20, 0, 6.283); cx.fill(); cx.strokeStyle = "#fff0b0"; cx.lineWidth = 3; cx.stroke();
    cx.fillStyle = "#2a1a10"; cx.beginPath(); cx.ellipse(x, y, 12, open ? 8 : 1.5, 0, 0, 6.283); cx.fill(); if (open) { cx.fillStyle = "#ffffff"; cx.fillRect(x - 2, y - 3, 4, 6) }
  }
  if (!a || a.k !== "sun" || a.a0 === undefined) return; const ox = b.x, oy = b.y - 20;
  if (!a.on) { cx.strokeStyle = "rgba(255,220,120,.7)"; cx.lineWidth = 3; cx.setLineDash([12, 10]); cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ox + Math.cos(a.a0) * 820, oy + Math.sin(a.a0) * 820); cx.stroke(); cx.setLineDash([]); return } // where the sweep starts
  if (a.si !== 2) return; let L = 820; for (const c of b.nb.cof) if (!c.gone && c.z < 60) { const d = dist(ox, oy, c.x, c.y); if (d < L && segDist(c.x, c.y, ox, oy, ox + Math.cos(a.ang) * d, oy + Math.sin(a.ang) * d) < 32) L = d } // stops at a coffin
  const ex = ox + Math.cos(a.ang) * L, ey = oy + Math.sin(a.ang) * L; cx.save(); cx.lineCap = "round";
  cx.strokeStyle = "rgba(255,200,90,.45)"; cx.lineWidth = 46; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ex, ey); cx.stroke();
  cx.strokeStyle = "rgba(255,236,170,.9)"; cx.lineWidth = 20; cx.stroke(); cx.strokeStyle = "#ffffff"; cx.lineWidth = 6; cx.stroke(); cx.restore();
  if (Math.random() < .5) part({ x: ex + rand(-10, 10), y: ey + rand(-10, 10), vy: -rand(40, 90), life: .4, size: 5, col: pick(["#ffd27a", "#ffffff"]), add: 1 });
}
// The decoys: three coffin slots round his home; the real Pharaoh takes one (a different one each time), fakes the others.
const nbSlots = b => [0, 1, 2].map(i => ({ x: b.hx + Math.cos(i * 2.094 + .5) * 210, y: b.hy + Math.sin(i * 2.094 + .5) * 140 }));
EDEF.pfake = { n: "Pharaoh", hp: 1, atk: 0, sp: 70, r: 40, h: 150, gold: 0, ai: "pfake", col: "#d8c9a0", col2: "#ffd27a", parry: false, think: nbFakeThink, draw: nbFakeDraw };
function nbFakeThink(e, dt) {
  const b = e.minion; if (!b) return; e.age = (e.age || 0) + dt; const t = tgtOf(b), d = dist(e.x, e.y, t.x, t.y); e.face = t.x < e.x ? -1 : 1; e.moving = d > 150; if (e.moving) steer(e, t.x, t.y, 70, dt);
  if (e.age > 15) { e.quiet = 1; e.hp = 0; killFoe(e); return } // the show is over
  if ((e.cd -= dt) <= 0) { e.cd = 3.4; bshot(b, "fx-skull", e.x, e.y - 60, Math.atan2(t.y - 24 - (e.y - 60), t.x - e.x), 300, { arm: .5, r: 12, reflect: false, col: "#b070ff", life: 3, bfx: { rot: "dir", s: 1 }, onHit: () => curseHero(b), onGone: p => bfx(b, "fx-skullhit", p.x, p.y, { ms: 70, s: 1.2 }) }) }
}
function nbFakeDraw(e) {
  if (e.dead) return; const i = Math.floor(T * 1000 / 210) % bCount("pharaoh", "idle"); shadow(e.x, e.y, 46, .3);
  if (!drawBFrame("pharaoh", e.moving ? "move" : "idle", e.moving ? Math.floor(T * 1000 / 150) % bCount("pharaoh", "move") : i, e.x, e.y, BCFG.pharaoh.scale * seqK("pharaoh", "idle"), e.face, { tint: e.flash > 0 ? "#ffffff" : null, tintA: .7 })) { cx.fillStyle = "#d8c9a0"; cx.fillRect(e.x - 24, e.y - 120, 48, 120) }
}
// Sand wall (phase 3): a wall of sand sweeps across the arena with one gap, its mouth; locusts (skulls) fly out of the mouth along its lane.
function nbSandWall(c, ang, gOff) { // two wall pieces and the lane through the gap, through lateral centre c (the hero), the gap gOff to one side
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx, W = 380, G = 80, mk = (lo, hi) => { const m = (lo + hi) / 2; return { shape: "line", x: c.x - dx * 560 + px * m, y: c.y - dy * 560 + py * m, ang, len: 1100, w: hi - lo, col: "240,200,120" } };
  return [mk(-W, gOff - G), mk(gOff + G, W), { shape: "line", x: c.x - dx * 560 + px * gOff, y: c.y - dy * 560 + py * gOff, ang, len: 1100, w: 44, col: "190,90,255" }];
}
NB.cfg.pharaoh = {
  scale: 2, r: 46, h: 150, /* true-pixel art (tools/bosses/grid-pharaoh.json); coffins and ghosts keep their old art (sc .35) */ wcol: "rgba(255,215,140,.9)", hw: 30, hh: 12, spd: 80, phases: [.66, .33], pace: 1.25, idle: [.9, .7, .5], poise: .14,
  ms: { dormant: 750, idle: 210, move: 150 }, enrageSeq: "atk-awaken", punish: ["curse", "wrap"],
  vs: { "anti-air": b => b.act && ["sun", "disks", "command", "sands", "decoy"].includes(b.act.k) ? 1.4 : 1 }, // he floats while he casts: reach and anti-air weapons hit harder then
  always: (b, dt) => pharTick(b, dt),
  overlay: pharOverlay,
  onEnrage: b => { const n = pharSt(b); toastMsg("The coffins burst open: ghosts rise!");
    for (const c of n.cof.slice(1)) { c.gone = true; bfx(b, "cof-burst", c.x, c.y - c.z, { ms: 90, s: 1 }); snd("spore-burst", { rate: .5 });
      const q = walkable(c.x, c.y) ? c : spotNear(b.x, b.y, 80, 200); const e = q && bspawn(b, "pghost", q.x, q.y, 2); if (e) Object.assign(e, { mhp: Math.round(b.mhp * .14), hp: Math.round(b.mhp * .14), atk: b.atk * .75, gs: "rise", gt: 0, inv: true }) } },
  atk: {
    // Command: every coffin that is free slams at his target, one after another (each follows you until 0.25 s before it slams). Co-op: each picks a different player.
    command: { seq: "atk-command", eseq: "atk-ecommand", t: [.4, .35, .2, .2, .9], rng: [0, 9999], cd: 5, w: 3, can: b => pharSt(b).cof.some(c => !c.gone && c.st === "hover"),
      strike: b => { snd("boss-roar", { rate: 1.3, vol: .5 }); let w = 0; for (const c of b.nb.cof) if (!c.gone && c.st === "hover") { bq(b, w, () => { if (c.st === "hover") slamAt(b, c, coop(b) > 0 ? anyFighter(b) : tgtOf(b), .45) }); w += .3 } } },
    // Curse bolt: purple skulls (roll, no parry; coffins do not stop them); each hit stacks a slow. Strings of 2-3. Enraged: two at a time.
    curse: { seq: "atk-curse", eseq: "atk-ecurse", t: [.4, .35, .15, .15, .9], rng: [120, 750], cd: 2.3, w: 3, multi: 1,
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 300, .5)); return (b.enraged ? [-.15, .15] : [0]).map(o => ({ shape: "line", x: s.x, y: s.y + 24, ang: q + o, len: 620, w: 30, col: "190,90,255" })) }, // purple: roll, it can't be parried
      strike: (b, a) => {
      const s = bFront(b, a.seq, 2, .7), base = aimAt(a, () => leadAng(s.x, s.y, 300)), n = b.enraged ? 2 : 1; snd("magic-cast", { rate: .7 });
      for (let v = 0; v < nPh(b, [2, 3, 3]) + (coop(b) > 0 ? 1 : 0); v++) bq(b, v * .3, () => { for (let i = 0; i < n; i++) bshot(b, "fx-skull", s.x, s.y, base + (n > 1 ? (i - .5) * .3 : 0) + rand(-.08, .08), 300, { r: 12, reflect: false, col: "#b070ff", life: 3, bfx: { rot: "dir", s: 1 }, onHit: () => curseHero(b), onGone: p => bfx(b, "fx-skullhit", p.x, p.y, { ms: 70, s: 1.2 }) }) }) } },
    // Bandage grab: a linen arm along a lane that tracks you until 0.2 s before; caught = bound (mash 6 to break) and it cuts while it holds, or a heavy hit and a throw. Phase 3: two arms.
    wrap: { seq: "atk-wrap", rng: [100, 560], cd: 5, w: 3, multi: 1, stages: (b, a) => stdA(b, a, .4, .35, .12, .3, 1.0),
      tg: (b, a) => { const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 640, .8)); return (b.phase > 2 ? [-.22, .22] : [0]).map(o => ({ shape: "line", x: s.x, y: s.y + 24, ang: q + o, len: 520, w: 28, col: "242,230,200" })) },
      strike: (b, a) => { snd("swing", { rate: .8 }); const s = bFront(b, a.seq, 2, .7), q = aimAt(a, () => leadAng(s.x, s.y, 640, .8));
        for (const o of b.phase > 2 ? [-.22, .22] : [0]) bshot(b, "fx-binding", s.x, s.y, q + o, 640, { force: 1, r: 14, reflect: false, life: .8, col: "#f2e6c8", bfx: { rot: "dir", s: .3 }, onHit: () => bindHero(b) }) } },
    // Hourglass (phase 2): sand crashes down on you (it tracks you until 0.2 s before), then in a ring round that spot: step out, then step back in.
    sands: { seq: "atk-command", eseq: "atk-ecommand", ph: 2, stages: (b, a) => stdA(b, a, .45, .8, .12, .3, .9), rng: [0, 9999], cd: 7, w: 2, tg: () => ({ x: BT.x, y: BT.y, r: 95 }), strike: (b, a) => { const h = a.tgH && a.tgH[0]; hourglass(b, h ? h.x : BT.x, h ? h.y : BT.y); snd("sand-rumble", { rate: 1.2 }) } },
    // Sun disk (phase 2): a beam sweeps across; hide behind a coffin.
    sun: { seq: "atk-sun", ph: 2, rng: [0, 9999], cd: 9, w: 2, stages: () => [{ f: 0, d: .5, tell: 1, face: 1, ev: "sunTell" }, { f: 1, d: .4, tell: 1 }, { f: [2, 3], cyc: .12, d: 2.2, ev: "sunGo", tick: sunTick }, { f: [4, 5], d: 1.1, rec: 1 }],
      sunTell: (b, a) => { a.dir = pick([-1, 1]); const q = angTo(b.x, b.y); a.a0 = q - a.dir * 1.3; a.a1 = q + a.dir * 1.3; a.ang = a.a0; snd("magic-cast", { rate: .5 }); // the cone: the whole sweep; hide behind a coffin
        telegraph(b, { shape: "cone", x: b.x, y: b.y, ang: q, half: 1.3, r: 820, t: .9 / a.spd * a.tellK }) }, sunGo: () => snd("fire-breath", { rate: .7, vol: .8 }) },
    // Sun disks (phase 2): 2-3 small disks orbit him; in turn each opens its eye (0.62 s) and fires a cross of 4 beams; the next opens as the last fires. Stand on the diagonals; coffins block the beams.
    disks: { seq: "atk-sun", ph: 2, rng: [0, 9999], cd: 8, w: 2,
      stages: (b, a) => { const n = Math.min(4, nPh(b, [0, 2, 3]) + (coop(b) > 0 ? 1 : 0)), m = a.spd; a.nd = n; a.dn = -1; const s = [{ f: 0, d: .5, tell: 1, face: 1, ev: "diskTell" }]; for (let i = 0; i <= n; i++) s.push({ f: i < n ? 1 : 2, d: (i < n ? .62 : .45) * m, ev: "pipe" }); s.push({ f: [4, 5], d: 1.0, rec: 1 }); return s },
      diskTell: (b, a) => { const q0 = rand(0, 6.283); b.nb.dk = Array.from({ length: a.nd }, (_, i) => ({ i, q0: q0 + i * 6.283 / a.nd, fz: false })); for (const d of b.nb.dk) nbDiskPos(b, d); snd("magic-cast", { rate: .6 }); popText(b.x, b.y - b.h - 30, "SUN DISKS!", "#ffd27a", true) },
      pipe: nbDiskPipe },
    // Mummy decoys (phase 3): three coffins open, each with a Pharaoh. The real one has a gold glint on his crown and casts twice as often; the fakes die in 1 hit and burst into skulls.
    decoy: { seq: "atk-decoy", ph: 3, rng: [0, 9999], cd: 20, w: 2, can: b => !myFoes(b, "pfake").length && !myFoes(b, "pghost").length, stages: (b, a) => stdA(b, a, .45, .55, .2, .3, 1.0),
      tg: b => nbSlots(b).map(s => ({ x: s.x, y: s.y, r: 70, col: "255,215,120", glint: 0 })),
      strike: b => { const S = nbSlots(b), n = pharSt(b), real = n.dn++ % 3; snd("spore-burst", { rate: .6 }); popText(b.x, b.y - b.h - 30, "WHICH ONE IS HE?", "#ffd27a", true);
        S.forEach((s, i) => { bfx(b, "cof-burst", s.x, s.y, { ms: 90, s: 1 }); if (i === real) { if (walkable(s.x, s.y)) { b.x = s.x; b.y = s.y } return }
          const e = bspawn(b, "pfake", s.x, s.y, 2); if (e) Object.assign(e, { cd: rand(1.5, 2.5), age: 0, onDie: x => { if (!x.quiet) { bfx(b, "cof-burst", x.x, x.y, { ms: 90, s: .6 }); ringShot(b, "fx-skull", x.x, x.y - 40, 6, 220, { r: 12, reflect: false, col: "#b070ff", life: 1.6, bfx: { rot: "dir", s: 1 }, onHit: () => curseHero(b) }) } } }) }) } },
    // Sand wall (phase 3): a wall of sand sweeps across the arena with one gap, its mouth; locusts fly out of the mouth along a purple lane (roll through it).
    face: { seq: "atk-face", ph: 3, rng: [0, 9999], cd: 14, w: 2, stages: (b, a) => { const n = pharSt(b); a.fd = n.fc++ % 4; return stdA(b, a, .5, .7, .2, .3, 1.3) },
      tg: (b, a) => { const ang = [0, Math.PI / 2, Math.PI, -Math.PI / 2][a.fd], c = ahead(.3, .8); return nbSandWall(c, ang, [-190, 120, -110, 200][a.fd]).map(s => Object.assign(s, { more: .1 })) },
      strike: (b, a) => { snd("sand-rumble", { rate: .8, vol: 1 }); shake(.5);
        (a.tgH || []).forEach((h, i) => { if (i < 2) bline(b, h.x, h.y, h.ang, "fx-dust", { sp: 340, len: h.w, life: 3.2, dmg: b.atk * 1.1, cols: ["#f1d3a0", "#d9b07a"], fill: "rgba(226,190,120,.8)", bfx: null }); else for (let k = 0; k < 6; k++) bq(b, k * .15, () => bshot(b, "fx-skull", h.x, h.y, h.ang, 330, { force: 1, r: 12, reflect: false, col: "#b070ff", life: 2.8, bfx: { rot: "dir", s: 1 }, onHit: () => curseHero(b) })) }) } }
  }
};

/* ---------- 2011 Keys: BREAKABLE TEETH (and a key swarm) ----------
   "Recovered from the Jupiter Tape": a big brass master key with a face in its ring (angry when enraged) summons small
   gold keys, each with the same face and its OWN HP bar. They act like a flock of little creatures, never a clump:
   separation steering keeps them apart while they orbit the master key. One at a time (two with more players) a key turns
   toward you, backs up and shows its lane (red strip, tracking until 0.2 s before), darts, overshoots, sits dazed (free hits)
   and flies back. Smart answer: parry a darting key and it flies back into the master key.
   TEETH: the big key's bit has three teeth, each powering one move: the VOLLEY, the LOCK RING and the LINE-UP wall. Damage dealt
   in the recovery of a move breaks its tooth (7 % of his HP; armor-break weapons break it faster). A broken tooth stays
   broken: the volley is thinner, the ring has more gaps, the wall is gone.
   Dramatic stab (the camera zooms on his face), the turn-and-drag (parry it: he is locked out and staggers). Phase 2: line up,
   lock ring (the gap moves once), keyhole (dead small keys drop as pickups; carry one into the keyhole on his head and he
   staggers 3 s; the carrier is slowed and cannot dash) and tape rewind (the last moves replay backwards as ghost copies).
   Phase 3: static skip (twice) into a stab. Enraged: SIGNAL LOST: static, red keys (faster), the wobble drop: four beats of
   rings, then a line-up wall plus a full volley.
   Alive at once: 3 / 4 / 6 by phase (+1 enraged), +2 for each extra player. Every game runs the keys for its own hero.
   The fight looks like found footage: scanlines, a REC dot and a 2011 timestamp.
   THE SHIP: a brass rocket stands ~350 px north of his home (solid, drawn in every state through cfg.groundAll). After he
   falls it glows and says the ship awaits (window.SHIP, STORY "ship-ready"). */
const keySt = b => nbs(b, () => ({ spawnT: .5, tw: { volley: 0, lock: 0, wall: 0 }, br: {}, rec: [], pk: [], carry: 0, keyCd: 0, hp0: null, chp: 0 }));
const keyRing = b => ({ x: b.x, y: b.y - bLift(b) - b.h * .72 }); // where small keys come out (the ring with the face)
EDEF.skey = { n: "Key", hp: 90, atk: 8, sp: 0, r: 14, h: 34, gold: 0, ai: "skey", float: 1, col: "#ffd27a", col2: "#b8862a", parry: true, think: keyThink, draw: drawKey };
const keysOf = b => myFoes(b, "skey");
const keyCap = b => nPh(b, [3, 4, 6]) + (b.enraged ? 1 : 0) + 2 * (crowd(b) - 1);
const KTEETH = { volley: 0, lock: 1, wall: 2 };
const keyFanN = b => Math.max(3, nPh(b, [5, 7, 9]) - (keySt(b).br.volley ? 3 : 0));
const keyRec = (b, o) => { const n = keySt(b); n.rec.push(Object.assign({ t: T }, o)); if (n.rec.length > 8) n.rec.shift() }; // what he did lately (for the tape rewind)
function keyTeethTick(b) { // damage dealt in the recovery of a tooth's move breaks that tooth
  const n = keySt(b), lost = (n.hp0 ?? b.hp) - b.hp, a = b.act; n.hp0 = b.hp;
  if (lost > 0 && a && a.k in KTEETH && a.stages[a.si].rec && !n.br[a.k]) { n.tw[a.k] += lost * (wHas("armor-break") ? 1.6 : 1);
    if (n.tw[a.k] >= b.mhp * .07) { n.br[a.k] = 1; b.stagger = Math.max(b.stagger || 0, .9); if (window.NET) NET.stg(b, .9); popText(b.x, b.y - b.h - 30, "TOOTH BROKEN! " + a.k.toUpperCase() + " WEAKER", "#ffe27a", true); snd("key-die", { rate: .7 }); shake(.5); burst(b.x, b.y - b.h * .6, 18, ["#ffe27a", "#d8a83a", "#ffffff"], 280, .5, 6) } }
}
function keysTick(b, dt) {
  if (b.mode === "phase" || b.hide) return; for (const e of keysOf(b)) if (b.enraged && !e.red) e.red = 1; // signal lost: every key turns red
  keyTeethTick(b); const n = keySt(b); n.keyCd -= dt;
  for (let i = n.pk.length - 1; i >= 0; i--) { const k = n.pk[i]; k.t += dt; if (k.t > 9) { n.pk.splice(i, 1); continue }
    if (!n.carry && n.keyCd <= 0 && !P.dead && dist(k.x, k.y, P.x, P.y) < 30) { n.pk.splice(i, 1); n.carry = 1; n.chp = me.hp; popText(P.x, P.y - 90, "KEY! TO HIS KEYHOLE!", "#ffe27a", true); snd("key-summon", { rate: 1.4 }) } }
  if (n.carry) { if (P.dead || me.hp < n.chp - .5) { n.carry = 0; if (!P.dead) popText(P.x, P.y - 90, "DROPPED!", "#ff9a8a", true) } else { n.chp = me.hp; P.mud = Math.min(P.mud, .8); P.dashCd = Math.max(P.dashCd, .2); // the carrier is slow and cannot dash
      if (dist(P.x, P.y, b.x, b.y) < b.r + 60 && !b.inv && b.mode !== "phase") { n.carry = 0; n.keyCd = 10; if (b.act) endAct(b, true); b.stagger = 3; if (window.NET) NET.stg(b, 3); popText(b.x, b.y - b.h - 30, "KEYHOLE! LOCKED UP!", "#ffe27a", true); snd("key-die"); shake(.6); burst(b.x, b.y - b.h * .7, 20, ["#ffe27a", "#ffffff"], 280, .5, 6) } } }
}
// Pop n new keys out of the ring (the summon move, and the enrage).
function summonKeys(b, n) {
  const s = keyRing(b); let k = 0; snd("key-summon"); ring(s.x, s.y, 10, 90, "#ffe27a", .4, 5);
  for (let i = 0; i < n && keysOf(b).length < keyCap(b); i++) {
    const q = rand(0, 6.283), x = b.x + Math.cos(q) * 60, y = b.y + Math.sin(q) * 40;
    const e = bspawn(b, "skey", walkable(x, y) ? x : b.x, walkable(x, y) ? y : b.y, 99); if (!e) continue; k++; bq(b, i * .12, () => bfx(b, "fx-pop", e.x, e.y - 30, { ms: 50, s: 1 }));
    Object.assign(e, { ks: "pop", kt: -i * .12, red: b.enraged ? 1 : 0, atk: b.atk * .4, q, vx: 0, vy: 0, sx: s.x, sy: s.y, cd: rand(.9, 1.9) + i * .3, rot: 0,
      onParry: perfect => keyReturn(b, e, perfect), dmgMul: () => e.ks === "daze" ? 1.5 : 1,
      onDie: x => { snd("key-die"); bfx(b, (x.red ? "kr" : "kb") + "-break", x.x, x.y - 30, { ms: 70, s: 2 }); burst(x.x, x.y - 30, 16, ["#ffe27a", "#d8a83a", "#ffffff"], 240, .5, 5); ring(x.x, x.y - 30, 4, 40, "#ffe27a", .25, 3);
        const n = keySt(b); if (b.phase > 1 && x.ks !== "back" && !x.quiet && n.pk.length + n.carry < 2) n.pk.push({ x: x.x, y: x.y, t: 0 }) } }); // phase 2: a dead key drops a pickup for the keyhole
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
  if (e.ks === "aim") { // backs up a little, turned toward its lane; the lane telegraph fills meanwhile and tracks you until 0.2 s before the dart
    e.x -= Math.cos(e.va) * 30 * dt; e.y -= Math.sin(e.va) * 30 * dt; e.rot = e.va;
    if (e.track && e.kt < aimT - .2) e.va = Math.atan2(P.y + (P.vy || 0) * e.lead - e.y, P.x + (P.vx || 0) * e.lead - e.x);
    if (e.kt > aimT) { e.ks = "dart"; e.kt = 0; e.hit = 0; snd("key-dart", { vol: .6 }) } return }
  if (e.ks === "dart") {
    const sp = b.enraged ? 720 : 600; e.x += Math.cos(e.va) * sp * dt; e.y += Math.sin(e.va) * sp * dt;
    if (Math.random() < .7) part({ x: e.x, y: e.y - 30, vx: -Math.cos(e.va) * 60, vy: -Math.sin(e.va) * 60, life: .25, size: 4, col: e.red ? "#ff6a5a" : "#ffe27a", add: 1 });
    if (!e.hit && !P.dead && dist(e.x, e.y, P.x, P.y) < 26) { e.hit = 1; const r = hurtPlayer(e.atk, e); if (r === "parry") return }
    if (e.kt > e.dartT || !walkable(e.x, e.y)) { e.ks = "daze"; e.kt = 0; if (!walkable(e.x, e.y)) { e.x -= Math.cos(e.va) * 20; e.y -= Math.sin(e.va) * 20 } } return }
  if (e.ks === "daze") { e.rot = e.va + Math.sin(e.kt * 20) * .25 * (1 - e.kt); if (Math.random() < .2) part({ x: e.x + rand(-10, 10), y: e.y - 50, vy: -30, life: .3, size: 3, col: "#ffe27a", add: 1 }); if (e.kt > .9) { e.ks = "orbit"; e.kt = 0; e.cd = rand(.9, 2) * (b.enraged ? .6 : 1) } return }
  if (e.ks === "back") { // parried: flies home into the master key
    e.x += Math.cos(e.va) * 760 * dt; e.y += Math.sin(e.va) * 760 * dt; e.va += clamp(angDiff(Math.atan2(b.y - b.h * .4 - e.y, b.x - e.x), e.va), -6 * dt, 6 * dt); e.rot = e.va;
    if (dist(e.x, e.y, b.x, b.y - b.h * .4) < b.r + 24 || e.kt > 1.2) { if (b.state === "fight" && !b.dead && !b.inv) { dealDmg(b, 3, { kb: 0, stop: .05, noCounter: 1 }); b.stagger = Math.max(b.stagger || 0, .5); if (window.NET) NET.stg(b, .5); popText(b.x, b.y - b.h - 20, "UNLOCKED!", "#ffe27a", true) } e.hp = 0; killFoe(e) } }
}
// t: the angle to fly (a formation), else at this game's hero where it is heading. The lane shows for the whole aim and (a lone key) follows you until 0.2 s before the dart.
function keyAim(e, b, va, aimT) {
  const d = dist(e.x, e.y, P.x, P.y), lead = d / 600 * rand(.2, .7);
  e.va = va ?? Math.atan2(P.y + (P.vy || 0) * lead - e.y, P.x + (P.vx || 0) * lead - e.x); e.ks = "aim"; e.kt = 0; e.track = va === undefined || va === null; e.lead = lead;
  e.dartT = va !== undefined && va !== null ? .9 : clamp((d + 160) / (b.enraged ? 720 : 600), .45, 1);
  telegraph(b, { shape: "line", x: e.x, y: e.y, ang: e.va, len: e.dartT * (b.enraged ? 720 : 600), w: 30, t: aimT, glint: 0, snd: va == null ? 1 : 0, at: h => { if (e.ks === "aim") { h.x = e.x; h.y = e.y; h.ang = e.va } } });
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
  if (d < 62 && !a.pullHit && (a.ph = (a.ph ?? .3) - dt) <= 0) { a.pullHit = 1; hurtPlayer(b.atk * .45, { x: b.x, y: b.y, noJump: 1, onParry: () => { b.stagger = Math.max(b.stagger || 0, 1.3); if (window.NET) NET.stg(b, 1.3); popText(b.x, b.y - b.h - 20, "LOCKED OUT!", "#ffe27a", true) } }) } // one hit per stab, when the 0.3 s ring in turn() fills; a parry (button) staggers him
}
function keySkip(b) { // tape glitch: static, gone, back somewhere else near its target
  snd("boss-teleport", { rate: 1.7 }); bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 });
  const q = spotNear(BT.x, BT.y, 160, 260); if (q) { b.x = q.x; b.y = q.y } bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 }); b.face = BT.x < b.x ? -1 : 1;
}
// Lock ring: small keys in a ring round the target (with a gap), glowing, then they all fly in. The gap MOVES once: at 0.5 s the keys at the next gap vanish and the old gap fills.
function lockRing(b, x0, y0) {
  const n = 16, wide = keySt(b).br.lock ? 4 : 2, g1 = Math.floor(rand(0, n)), g2 = (g1 + 5 + Math.floor(rand(0, 4))) % n, q0 = rand(0, 6.283), f = bFrame(b.id, "fx-lockring", 0), sd = (i, g) => (i - g + n) % n < wide, A = 1.2, pos = i => { const q = q0 + i / n * 6.283; return [x0 + Math.cos(q) * 220, y0 - 24 + Math.sin(q) * 132] }, spawn = (i, arm) => { const [x, y] = pos(i); return bshot(b, (b.enraged ? "kr" : "kb") + "-dart", x, y, Math.atan2(y0 - 24 - y, x0 - x), 300, { force: 1, arm, noTg: 1, r: 9, ghost: 1, life: 2.2, bfx: { rot: "dir", s: 1.5 } }) };
  bfx(b, "fx-lockring", x0, y0, { ground: true, ms: 220, s: f ? 440 / (f[2] * bK("keys")) : 1 }); snd("boss-tell", { rate: .8 });
  const going = []; for (let i = 0; i < n; i++) if (!sd(i, g1)) { const p = spawn(i, A + i * .02); if (p && sd(i, g2)) going.push(p) } // the keys that will vanish
  bq(b, .35, () => { for (const p of going) glow(p.x, p.y, 40, "rgba(255,226,122,.9)", .3) });
  bq(b, .5, () => { for (const p of going) { const k = PROJ.indexOf(p); if (k >= 0) { PROJ.splice(k, 1); burst(p.x, p.y, 5, ["#ffe27a", "#ffffff"], 120, .25, 3) } } for (let i = 0; i < n; i++) if (sd(i, g1) && !sd(i, g2)) { const [x, y] = pos(i); bfx(b, "fx-pop", x, y, { ms: 50, s: 1 }); spawn(i, A - .5 + i * .02) } });
}
// A fan of key darts along the lanes (straight; every lane was shown); w: which wave (0.3 s apart).
function nbFan(b, s, base, n, sp, w) { for (let i = 0; i < n; i++) bq(b, w * .3 + i * .04, () => bshot(b, (b.enraged ? "kr" : "kb") + "-dart", s.x, s.y, base + (i - (n - 1) / 2) * .14, sp, { r: 9, life: 1.4, bfx: { rot: "dir", s: 1.5 } })) }
function keysOverlay(b, vx, vy, vw, vh) { // found footage
  if (dist(P.x, P.y, b.x, b.y) > 1300) return; cx.save();
  const n = keySt(b), by = b.y - bLift(b) - b.h - 24; // the three teeth: volley, lock ring, line-up wall
  for (const [k, i] of Object.entries(KTEETH)) { const x = b.x + (i - 1) * 26, br = n.br[k], hurt = !br && n.tw[k] > b.mhp * .035, on = b.act && b.act.k === k;
    cx.fillStyle = br ? "#4a4a56" : on ? "#ffffff" : hurt ? "#d89a3a" : "#ffd27a"; cx.beginPath(); cx.moveTo(x - 8, by); cx.lineTo(x + 8, by); cx.lineTo(x + (br ? 3 : 0), by + 16); cx.closePath(); cx.fill(); cx.strokeStyle = "#1a1230"; cx.lineWidth = 2; cx.stroke();
    if (hurt || br) { cx.strokeStyle = "#1a1230"; cx.beginPath(); cx.moveTo(x - 2, by + 2); cx.lineTo(x + 2, by + 8); cx.stroke() } }
  if (n.carry) { const x = P.x, y = P.y - 96; cx.fillStyle = "#ffe27a"; cx.strokeStyle = "#1a1230"; cx.lineWidth = 2; cx.beginPath(); cx.arc(x - 8, y, 7, 0, 6.283); cx.fill(); cx.stroke(); cx.fillRect(x - 2, y - 3, 16, 6); cx.fillRect(x + 8, y + 2, 4, 6) } // the key over your head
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
function keysGround(b) { // keyhole pickups: dead small keys lying about
  const n = b.nb; if (!n) return; for (const k of n.pk) { const y = k.y - 8 - Math.abs(Math.sin(T * 4 + k.x)) * 6; shadow(k.x, k.y, 10, .25); cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(k.x, y, 30, "rgba(255,226,122,.45)"); cx.restore();
    cx.fillStyle = "#ffe27a"; cx.strokeStyle = "#1a1230"; cx.lineWidth = 2; cx.beginPath(); cx.arc(k.x - 6, y, 6, 0, 6.283); cx.fill(); cx.stroke(); cx.fillRect(k.x - 1, y - 3, 14, 6); cx.fillRect(k.x + 7, y + 2, 4, 6) }
}
NB.cfg.keys = {
  scale: 2, fxs: .7, r: 44, h: 190, wcol: "rgba(255,215,120,.9)", hw: 26, hh: 12, spd: 90, phases: [.66, .33], hover: 26, noHop: 1, pace: 1.25, idle: [.8, .6, .4], poise: .1, eye: [.15, .66], // new art is true pixels (2 world px each, like the hero); the enraged rows are still the old painted sheet
  ms: { dormant: 800, idle: 180, move: 140 }, enrageSeq: "atk-signal", punish: ["volley", "stab"],
  always: (b, dt) => keysTick(b, dt), overlay: keysOverlay, ground: keysGround, groundAll: b => nbShipDraw(b, nbShip), // groundAll: drawn in every boss state (the ship)
  onEnrage: b => { toastMsg("SIGNAL LOST"); summonKeys(b, 2) },
  atk: {
    // Summon: the ring flares and small keys pop out (up to the cap).
    summon: { seq: "atk-summon", stages: () => castSt(.5, .25, .6), rng: [0, 9999], cd: 4, w: 5, can: b => keysOf(b).length < keyCap(b), tg: b => ({ x: b.x, y: b.y, r: 90, col: "255,215,120", glint: 0 }), strike: b => summonKeys(b, nPh(b, [2, 3, 3]) + crowd(b) - 1) },
    // Key volley (tooth 1): a fan of small key darts from the ring along the shown lanes (they track you until 0.2 s before; white ring: parry them). Enraged: a second fan. A broken tooth: a thinner fan, no second wave.
    volley: { seq: "atk-volley", eseq: "atk-evolley", t: [.42, .35, .15, .15, .8], rng: [0, 9999], cd: 3.2, w: 3, multi: 1,
      tg: (b, a) => { const s = keyRing(b), n = keyFanN(b), q = aimAt(a, () => towardP(b, s.x, s.y)); const L = []; for (let i = 0; i < n; i++) L.push({ shape: "line", x: s.x, y: s.y + 24, ang: q + (i - (n - 1) / 2) * .14, len: 520, w: 18 }); return L },
      strike: b => {
        const s = keyRing(b), n = keyFanN(b), base = aimAt(b.act, () => towardP(b, s.x, s.y)), two = b.enraged && !keySt(b).br.volley; snd("key-dart", { rate: .8 }); keyRec(b, { k: "fan", x: s.x, y: s.y + 24, ang: base, n });
        if (two) for (let i = 0; i < n; i++) telegraph(b, { shape: "line", x: s.x, y: s.y + 24, ang: base + (i - (n - 1) / 2) * .14, len: 520, w: 18, t: .45, snd: 0, glint: 0 }); /* the second fan flies the same lanes: keep them shown */
        for (let w = 0; w < (two ? 2 : 1); w++) nbFan(b, s, base, n, 430, w) } }, /* life 1.4 s x 430 = 600 px: the shown lanes are 520 px and the darts keep going */
    // Master key: the camera zooms on his face with a sting, then he stabs along a lane (it tracks until 0.2 s before), then turns like a key in a lock and drags you in (the ring shows the pull; parry the drag to lock him out). Phase 3: may skip to a new spot first.
    stab: { seq: "atk-stab", eseq: "atk-estab", rng: [0, 700], cd: 3.2, w: 3, stages: () => [{ f: 0, d: .35, tell: 1, face: 1, ev: "tell" }, { f: 1, d: .4, tell: 1, face: 1, ev: "aim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > lockT(b)) { aimLane(b, a, 300, BT); a.ex = b.x + Math.cos(a.ang) * 300; a.ey = b.y + Math.sin(a.ang) * 300 } } }, { f: 2, d: .32, ev: "strike", tick: keyRun }, { f: [3, 4], cyc: .15, d: .8, ev: "turn", tick: keyPull }, { f: 5, d: 1.0, rec: 1 }],
      tell: () => { FX.zoom = Math.max(FX.zoom, .1); snd("key-summon", { rate: .5, vol: .7 }) }, // the dramatic zoom and sting
      aim: (b, a) => { if (b.phase > 2 && Math.random() < .45) keySkip(b); aimLane(b, a, 300); a.ex = b.x + Math.cos(a.ang) * 300; a.ey = b.y + Math.sin(a.ang) * 300; telegraph(b, { x: a.ex, y: a.ey, r: 150, col: "190,90,255", t: .4 / a.spd * a.tellK + .32, snd: 0, glint: 0, at: h => { h.x = a.ex; h.y = a.ey } }) },
      strike: (b, a) => { snd("dash", { rate: .6 }); keyRec(b, { k: "stab", x: b.x, y: b.y - 10, ang: a.ang }) },
      turn: (b, a) => { snd("boss-teleport", { rate: .6 }); bfx(b, "fx-pull", b.x, b.y, { loop: 1, life: .8 / a.spd, ms: 90, s: 2.4, ground: true }); bfx(b, "fx-impact", b.x + b.face * 70, b.y - 20, { ms: 60, s: 1.5 }); telegraph(b, { x: b.x, y: b.y, r: 62, t: .3, snd: 0 }) } },
    // Line up (phase 2, tooth 3): every small key forms a wall beside you with one gap, then they all fly through together. A broken tooth: no wall.
    wall: { seq: "cast", ph: 2, stages: () => castSt(.4, .2, 1.6), rng: [0, 9999], cd: 8, w: 3, can: b => !keySt(b).br.wall && keysOf(b).filter(e => e.ks === "orbit" || e.ks === "daze").length >= 3, strike: b => keyWall(b) },
    // Lock ring (phase 2, tooth 2): keys circle you, then close in; the gap moves once at 0.5 s (the keys at the next gap glow, then vanish). A broken tooth: a wider gap.
    lock: { seq: "atk-lock", ph: 2, t: [.5, .4, .2, .2, .9], rng: [0, 9999], cd: 7, w: 2, multi: 1, tg: b => ({ x: BT.x, y: BT.y, r: 220, col: "255,215,120", glint: 0 }), strike: (b, a) => { const h = a.tgH && a.tgH[0], x = h ? h.x : BT.x, y = h ? h.y : BT.y; lockRing(b, x, y); keyRec(b, { k: "ring", x, y }) } },
    // Tape rewind (phase 2): a static skip, then the last moves he made replay BACKWARDS as ghost copies (real damage), each shown 0.4 s before it hits.
    rewind: { seq: "atk-rewind", ph: 2, rng: [0, 9999], cd: 9, w: 2, can: b => keySt(b).rec.filter(r => T - r.t < 7).length >= 2,
      stages: (b, a) => { a.L = keySt(b).rec.filter(r => T - r.t < 7).slice(-3).reverse(); return [{ f: [0, 1], cyc: .06, d: .4, tell: 1, face: 1, ev: "rwTell" }, { f: [2, 3], cyc: .1, d: (.1 + a.L.length * .5 + .4) * a.spd, ev: "rwGo" }, { f: 5, d: 1.0, rec: 1 }] },
      rwTell: (b, a) => { snd("boss-teleport", { rate: 1.2 }); bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 }); popText(b.x, b.y - b.h - 30, "REWIND!", "#8ae0ff", true);
        a.L.forEach((r, i) => { const t0 = .45 + i * .5, ghost = "120,220,255", shapes = r.k === "fan" ? Array.from({ length: r.n }, (_, j) => ({ shape: "line", x: r.x, y: r.y, ang: r.ang + (j - (r.n - 1) / 2) * .14, len: 520, w: 18 })) : r.k === "stab" ? [{ shape: "line", x: r.x, y: r.y, ang: r.ang, len: 300, w: 120 }] : [{ x: r.x, y: r.y, r: 160 }];
          bq(b, t0 - .4, () => { for (const s of shapes) telegraph(b, Object.assign({ t: .4, col: ghost, snd: 0, glint: 0 }, s)); snd("key-dart", { rate: 1.6, vol: .4 }) });
          bq(b, t0, () => { snd("key-dart", { rate: 1.2 }); shake(.25); for (const s of shapes) { if (s.shape === "line") { const x1 = s.x + Math.cos(s.ang) * s.len, y1 = s.y + Math.sin(s.ang) * s.len; nbSeg(b, s.x, s.y, x1, y1, Math.max(12, s.w / 2), .9, .25); for (let k = 0; k < 5; k++) bq(b, k * .02, () => bfx(b, "fx-static", lerp(s.x, x1, k / 4), lerp(s.y, y1, k / 4) - 20, { ms: 50, s: 1 })) } else areaHit(b, s.x, s.y, s.r - 8, .9) } }) }) } },
    // Static skip (phase 3): the tape skips twice, it reappears next to you and stabs.
    skip: { seq: "atk-skip", ph: 3, rng: [0, 9999], cd: 6, w: 2, quick: 1, next: () => "stab", stages: () => [{ f: [0, 1], cyc: .05, d: .2, ev: "skipOut" }, { f: [2, 3], cyc: .1, d: .25 }, { f: [4, 5], cyc: .1, d: .15, ev: "skipIn" }, { f: [0, 1], cyc: .05, d: .18, ev: "skipOut" }, { f: [4, 5], cyc: .1, d: .18, ev: "skipIn" }],
      skipOut: b => { snd("boss-teleport", { rate: 1.6 }); bfx(b, "fx-static", b.x, b.y - 70, { ms: 50, s: 2 }) }, skipIn: b => keySkip(b) },
    // Wobble drop (enraged): four beats, each a low ring from him (jump or dash it; rest between), then the DROP: a line-up wall and a full volley together.
    drop: { seq: "atk-drop", rng: [0, 9999], cd: 11, w: 3, can: b => b.enraged,
      stages: (b, a) => { const m = a.spd, S = (d, o) => Object.assign({ d: d * m }, o), s = [{ f: 0, d: .45, tell: 1, face: 1, ev: "tell" }]; for (let i = 0; i < 4; i++) s.push(S(.5, { f: i % 2, ev: "beat" })); s.push(S(.7, { f: 2, ev: "dropWarn" }), S(.25, { f: 3, ev: "dropGo" }), { f: 5, d: 1.2, rec: 1 }); return s },
      tell: b => { popText(b.x, b.y - b.h - 30, "DROP INCOMING", "#ffe27a", true); snd("boss-roar", { rate: 1.4, vol: .5 }) },
      beat: (b, a) => { a.bt = (a.bt || 0) + 1; snd("boss-slam", { rate: 1 + a.bt * .1, vol: .8 }); shake(.3); ring(b.x, b.y - 20, 20, 120, "#ffe27a", .3, 6); bwave(b, b.x, b.y, "fx-impact", { sp: 330, low: 1, dmg: b.atk * .6, col: "rgba(255,226,122,.9)", life: 1.1 }) },
      dropWarn: (b, a) => { const s = keyRing(b), n = 9, q = towardP(b, s.x, s.y); a.dq = q; snd("boss-tell", { rate: .7 }); for (let i = 0; i < n; i++) telegraph(b, { shape: "line", x: s.x, y: s.y + 24, ang: q + (i - (n - 1) / 2) * .14, len: 520, w: 18, t: .7, snd: 0, glint: 0 }); keyWall(b) },
      dropGo: (b, a) => { const s = keyRing(b); snd("key-dart", { rate: .7 }); shake(.6); keyRec(b, { k: "fan", x: s.x, y: s.y + 24, ang: a.dq, n: 9 }); nbFan(b, s, a.dq, 9, 430, 0) } }
  }
};

/* ---------- The ship (2011 Keys guards it) ----------
   A brass rocket ~350 px north of his home: solid for the hero, drawn in every boss state (sleeping, fighting, gone) through
   cfg.groundAll (js/bosses.js drawBossGround). Once the Keys are beaten the engines glow and a prompt shows when the hero stands
   near. window.SHIP = { x, y, ready }; STORY.set("ship-ready") once it is ready. */
const nbShip = window.SHIP = { x: 0, y: 0, ready: false, told: false };
const nbKeys = BOSSES.find(b => b.id === "keys");
{ const x0 = nbKeys.hx, y0 = nbKeys.hy - 350; let q = null;
  try { for (let r = 0; r <= 160 && !q; r += 16) for (let k = 0; k < 12 && !q; k++) { const a = k / 12 * 6.283, x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r * .75; if (walkable(x, y) && walkable(x - 50, y) && walkable(x + 50, y)) q = { x, y } } } catch (e) { }
  q ||= { x: x0, y: y0 }; nbShip.x = q.x; nbShip.y = q.y; RECTS.push({ x: q.x - 46, y: q.y - 22, w: 92, h: 26 }) } // solid: the hero walks round it
function nbShipDraw(b, o) {
  const x = Math.round(o.x), y = Math.round(o.y), ready = nbShip.ready; shadow(x, y, 60, .32);
  const A = BATL.keys, art = A && A.j.seq["pr-ship"] && drawBFrame("keys", "pr-ship", ready ? 4 + Math.floor(T * 6) % 2 : Math.floor(T * 5) % 4, x, y, BCFG.keys.scale * seqK("keys", "pr-ship"), 1);
  if (!art) { const R = (c, dx, dy, w, h) => { cx.fillStyle = c; cx.fillRect(x + dx, y + dy, w, h) };
    R("#2a2236", -62, -14, 124, 14); R("#3a3046", -52, -28, 104, 14); R("#8a5a2a", -54, -96, 24, 70); R("#8a5a2a", 30, -96, 24, 70); R("#a8702a", -50, -92, 14, 60); R("#a8702a", 36, -92, 14, 60); // launch frame and fins
    R("#6a4a1a", -30, -178, 60, 152); R("#b8862a", -26, -178, 52, 152); R("#e0b050", -20, -178, 10, 152); R("#8a6420", 14, -178, 12, 152); R("#6a4a1a", -30, -100, 60, 6); R("#6a4a1a", -30, -60, 60, 6); // body, light edge, shade, rivet bands
    cx.fillStyle = "#b8862a"; cx.beginPath(); cx.moveTo(x - 30, y - 178); cx.lineTo(x, y - 214); cx.lineTo(x + 30, y - 178); cx.closePath(); cx.fill(); cx.fillStyle = "#e0b050"; cx.beginPath(); cx.moveTo(x - 20, y - 178); cx.lineTo(x, y - 206); cx.lineTo(x - 6, y - 178); cx.closePath(); cx.fill();
    cx.fillStyle = "#1a1230"; cx.beginPath(); cx.arc(x, y - 138, 17, 0, 6.283); cx.fill(); cx.fillStyle = ready ? "#9af0ff" : "#4a8aa8"; cx.beginPath(); cx.arc(x, y - 138, 13, 0, 6.283); cx.fill(); cx.fillStyle = "rgba(255,255,255,.6)"; cx.fillRect(x - 8, y - 146, 5, 5); // window
    for (let i = 0; i < 4; i++) { cx.fillStyle = (Math.floor(T * 3) + i) % 2 ? "#ff5a4a" : "#ffe27a"; cx.fillRect(x - 21 + i * 14, y - 82, 6, 6) } } // blinking lights
  if (ready) { cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(x, y - 6, 80 + Math.sin(T * 14) * 8, "rgba(255,170,60,.55)"); cx.restore(); cx.fillStyle = Math.floor(T * 20) % 2 ? "#ffd27a" : "#ff8a3a"; cx.beginPath(); cx.moveTo(x - 14, y - 26); cx.lineTo(x, y + 4 + Math.sin(T * 30) * 5); cx.lineTo(x + 14, y - 26); cx.closePath(); cx.fill(); // engines lit
    if (Math.random() < .5) part({ x: x + rand(-14, 14), y: y - 6, vy: rand(20, 60), vx: rand(-30, 30), life: .5, size: 5, col: pick(["#ffd27a", "#ff8a3a", "#6d5466"]), add: 1 }) }
  if (ready && !P.dead && dist(P.x, P.y, x, y) < 120) { cx.save(); cx.font = "bold 16px 'Pixelify Sans',monospace"; cx.textAlign = "center"; const s = "The ship awaits… (the next world is not open yet)", ty = y - 236; cx.lineWidth = 4; cx.strokeStyle = "#1a1230"; cx.strokeText(s, x, ty); cx.fillStyle = "#ffe27a"; cx.fillText(s, x, ty); cx.restore() }
}
setInterval(() => { // the ship is ready once the Keys are beaten (saved progress, or he fell just now)
  const r = typeof me !== "undefined" && !!me && ((!!me.bosses && !!me.bosses.keys) || (nbKeys.state === "gone" && nbKeys.dead));
  if (r !== nbShip.ready) { nbShip.ready = r; if (!r) nbShip.told = false }
  if (r && !nbShip.told && typeof STORY !== "undefined" && STORY && STORY.set) { nbShip.told = true; STORY.set("ship-ready") }
}, 500);
