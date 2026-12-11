/* Eternal Realms v2: the four new guardians (design: tools/bosses/V2-SEQUENCES.md). They run on the shared boss controller in
   js/bosses.js, which is loaded after this file and merges NB2 into its tables (BFILE, BALIAS, BCFG, BPH). Each keeps its
   fight state in b.nb (cleared with the boss).

   The Honk Lord          (Meadows, Lv 5, meme): GOSLING BRIGADE. Goslings waddle behind it along its own path and nip. Killing one
     makes the goose angry: its next move is held and chains a follow-up. Moves: neck jab string (last peck held), honk cone
     (knockback; enraged: front then back), double wing buffet + hop, waddle charge, call the goslings. Phase 2: fly up and
     dive-bomb twice on a shadow that tracks until 0.25 s before. Enraged: HONK OF DOOM (a huge low ring to jump), then a
     gosling stampede in lanes with one gap.
   The Glass Widow        (Dunes, Lv 9): GLASS THREADS. Threads pin between anchor spikes (3 HP each, breakable) and slow whoever
     crosses them. PLUCK makes every thread shimmer 0.6 s, then hits along its whole length (breaking an anchor cuts its
     thread). Moves: leg stab string, thread shot, pluck, glass rain (the last shard tracks), pounce (tracks until 0.2 s, low
     shard ring). Phase 2: cocoon spit (caught = webbed, mash to escape). Phase 3: hourglass flip (glasslings hatch along threads).
   The Penitent Ashknight (Volcano, Lv 13): CHAIN OF PENANCE. Phases 1-2 a chain ties him to the anchor stone in the arena
     centre: he cannot walk past the drawn ring, but his censer flail reaches beyond. Moves: wide flail swing, overhead flail
     slam (tracked, ember pool), 3-step sword thrust (last delayed), censer smoke clouds, chain yank (caught = pulled in, then a
     slam), kneel and pray (heals 3 % per s for 2.5 s unless broken: punish him). Phase 3 UNCHAINED: walks free, whirling flail walk,
     chain dash.
   The Pale Hierophant    (Frost, Lv 19): CANDLES OF THE VIGIL. Four candles (3 HP) burn round his clearing; while any burns and he
     was not hit for 3 s he heals 0.4 % per s per candle. Phase 3 LAST RITE every 16 s: a 2.5 s countdown, then everything
     outside a lit candle's glow takes a huge hit (snuff candles and you remove your own safe spots). Moves: staff string (2 sweeps +
     delayed slam), halo blades (one white = parry), bell toll (two low rings), frozen procession (ghost lanes, one gap),
     ascension (shadow, late lock, radial ice lines), communion pull (then a halo burst ring).
   Art: assets/sprites/bosses/{honk-lord,glass-widow,ashknight,pale-hierophant} (ART-BOSSES). Until an atlas exists the boss
   draws a tinted placeholder from another boss (ph: [atlas, CSS filter]) and alias maps its moves onto that atlas's rows.
   Minions (goslings, glasslings, anchors, candles) are drawn in code. Loaded after js/newbosses.js (uses nbs, segDist), before
   js/bosses.js: everything from js/bosses.js is only called at run time. */
const NB2 = {
  file: { goose: "honk-lord", widow: "glass-widow", ashknight: "ashknight", hierophant: "pale-hierophant" },
  ph: {
    goose: ["storm-stag", "grayscale(1) brightness(1.5) contrast(1.1)"],
    widow: ["scarab-queen", "sepia(1) saturate(1.8) hue-rotate(-15deg) brightness(1.05)"],
    ashknight: ["forgemaster", "grayscale(.75) brightness(.72) contrast(1.25)"],
    hierophant: ["frost-wraith", "brightness(1.2) saturate(.6) hue-rotate(15deg)"]
  },
  alias: {}, // filled per boss below: new sequence -> placeholder row
  cfg: {}
};
// The four bosses join BOSSES (js/foes.js) unless the WORLD stream already lists them with their clearings. Homes here are
// placeholders near today's bosses of the same province.
for (const e of [
  { id: "goose", n: "The Honk Lord", sub: "Terror of the Millpond", hx: 355 * KS - 700, hy: 543 * KS + 600, r: 46, h: 120, col: "#f2efe6", col2: "#ff9a3a", roar: 1.7 },
  { id: "widow", n: "The Glass Widow", sub: "She Who Weaves the Hours", hx: 713 * KS + 900, hy: 943 * KS - 300, r: 54, h: 120, col: "#c89a4a", col2: "#ffe0a0", roar: 1.3 },
  { id: "ashknight", n: "The Penitent Ashknight", sub: "Chained Keeper of the Dead God", hx: 1158 * KS - 800, hy: 835 * KS - 500, r: 44, h: 160, col: "#6a6466", col2: "#ff8a3a", roar: .75 },
  { id: "hierophant", n: "The Pale Hierophant", sub: "Last Priest of the Frozen God", hx: 434 * KS + 1000, hy: 71 * KS + 500, r: 40, h: 170, col: "#dfe8f2", col2: "#7ac8ff", roar: 1.1 }
]) if (!BOSSES.find(b => b.id === e.id)) BOSSES.push(Object.assign({ mhp: 1000, atk: 30, tier: 2, gold: 0 }, e)); // HP and damage come from the level (js/bosses.js BLV)

/* ---------- Shared helpers (dk = darkbosses) ---------- */
// 12-frame attack rows (V2-SEQUENCES.md): custom stage lists are written for 12 frames; on a 6-frame stand-in row they are squeezed.
const DK_M = [0, 0, 1, 1, 1, 1, 2, 3, 3, 4, 5, 5];
const dkSt = (b, a, S) => bCount(b.id, a.seq) >= 12 ? S : S.map(s => s.f === undefined ? s : Object.assign({}, s, { f: Array.isArray(s.f) ? s.f.map(i => DK_M[i]) : DK_M[s.f] }));
const dkR = (c, x, y, w, h) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) };
// A point d px from b toward the target (never past it by more than 30).
const dkSpot = (b, t, d) => { const q = Math.atan2(t.y - b.y, t.x - b.x), k = Math.min(d, dist(b.x, b.y, t.x, t.y) + 30); return { x: b.x + Math.cos(q) * k, y: b.y + Math.sin(q) * k } };
const dkFront = (b, a) => bFront(b, a.seq, 6, .6);
// Cone tests and aims live on the squashed ground ellipse the telegraphs draw (js/worldboss.js).
const dkAng = (x, y) => Math.atan2((BT.y - y) / .6, BT.x - x);
const dkCone = (x, y, ang, half, r) => { const dx = P.x - x, dy = (P.y - y) / .6; return Math.hypot(dx, dy) < r && Math.abs(angDiff(Math.atan2(dy, dx), ang)) < half };
// A cone hit that stays live 0.22 s, with a shove away from its tip.
function dkConeHit(b, x, y, ang, half, r, mult, push) {
  linger(b, .22, () => { if (!P.dead && dkCone(x, y, ang, half, r)) { const h = hurtPlayer(b.atk * mult, { x: b.x, y: b.y, noJump: 1 }, "area"); if (h) { b.hitAt = b.clock; if (push) { const q = Math.atan2(P.y - y, P.x - x); moveEnt(P, Math.cos(q) * push, Math.sin(q) * push) } } return h } });
}
// A telegraph circle that follows the target (f(target) -> {x, y}) until lockT before it lands; read h.x / h.y when it hits.
function dkTrack(b, f, r, t, o) {
  const tgt = BT, p = f(tgt), h = telegraph(b, Object.assign({ x: p.x, y: p.y, r, t, snd: 0, glint: 0 }, o));
  h.at = k => { if (k.life - k.t > lockT(b) && !tgt.dead) { const q = f(tgt); k.x = q.x; k.y = q.y } }; return h;
}
// While a hold (web, chain) has the hero, the boss waits instead of starting a new move.
const dkHold = b => { if (P.pinS && P.pinS.b === b && b.mode === "idle") b.cd = Math.max(b.cd, .3) };
// A string of hits at the target: a tracked circle for each, the last one delayed (o.late). o: seq, n, reach, r, mult[], t1, t2, gap, late, rec, step, rng, cd, w.
function dkChain(o) {
  return {
    seq: o.seq, rng: o.rng, cd: o.cd, w: o.w, ph: o.ph, until: o.until,
    stages: (b, a) => {
      const k = typeof o.n === "function" ? o.n(b) : o.n, S = [{ f: [0, 1, 2], d: o.t1, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: o.t2, tell: 1, face: 1, ev: "hold" }];
      for (let i = 0; i < k; i++) { S.push({ f: 6, d: .1, live: 1, ev: "hit" }); if (i < k - 1) S.push({ f: [3, 4], d: o.gap + (i === k - 2 ? o.late : 0), tell: 1, face: 1, ev: "re" }); else S.push({ f: [7, 8], d: .2, live: 1 }, { f: [9, 10, 11], d: o.rec, rec: 1 }) }
      return dkSt(b, a, S);
    },
    tg: b => ({ shape: "circle", x: dkSpot(b, BT, o.reach).x, y: dkSpot(b, BT, o.reach).y, r: o.r }),
    re: (b, a) => { a.mk = dkTrack(b, t => dkSpot(b, t, o.reach), o.r, a.stages[a.si].d / a.spd * a.tellK) },
    hit: (b, a) => {
      const i = a.ix = (a.ix ?? -1) + 1, h = i ? a.mk : a.tgH && a.tgH[0], p = h ? { x: h.x, y: h.y } : dkSpot(b, BT, o.reach);
      snd("swing", { rate: .9 + i * .1 }); shake(.2 + .1 * i); ring(p.x, p.y - 6, 10, 56, "#fff0dc", .25, 4); burst(p.x, p.y - 10, 6, [b.col, b.col2, "#ffffff"], 170, .3, 4);
      areaHit(b, p.x, p.y, o.r, o.mult[Math.min(i, o.mult.length - 1)]);
      if (o.step) { const q = Math.atan2(p.y - b.y, p.x - b.x); moveEnt(b, Math.cos(q) * o.step, Math.sin(q) * o.step) }
    }
  };
}
// A strike from the sky: the boss leaves (hidden stage), a shadow follows the target until 0.25 s before it lands, then the boss falls on it.
// Call from the hidden stage's event. fall(x, y, k) draws the falling shape (k 0-1 through the fall). The mark is kept in a.mk.
function dkSky(b, a, r, mult, fall, land) {
  const d = Math.max(.6, a.stages[a.si].d / a.spd), tgt = BT;
  const m = a.mk = bmark(b, tgt.x, tgt.y, r, d, h => { if (walkable(h.x, h.y)) { b.x = h.x; b.y = h.y } shake(.5); snd("boss-slam"); areaHit(b, h.x, h.y, r, mult); if (land) land(h) }, "255,70,70");
  m.at = h => { if (h.life - h.t > .25 && !tgt.dead) { h.x = lerp(h.x, tgt.x, .14); h.y = lerp(h.y, tgt.y, .14) } };
  BFX.push({ id: b.id, x: m.x, y: m.y, t: 0, life: d, vx: 0, vy: 0, owner: b, follow: e => { e.x = m.x; e.y = m.y }, draw: e => { const k = e.t / e.life; if (k > .4) fall(e.x, e.y - 560 * Math.pow(1 - (k - .4) / .6, 2), k) } });
}
// Parallel lanes across the fight with one gap: telegraph strips, then a runner in every lane but the gap. Returns whether the lanes are vertical.
function dkLanes(b, o) {
  const tgt = BT, vert = o.vert ?? Math.random() < .5, dir = Math.random() < .5 ? 1 : -1, n = o.n, gap = 1 + Math.floor(Math.random() * (n - 2)), L = 1300, ang = vert ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI;
  for (let i = 0; i < n; i++) {
    if (i === gap) continue;
    const off = (i - (n - 1) / 2) * o.sep, x0 = vert ? tgt.x + off : tgt.x - dir * L / 2, y0 = vert ? tgt.y - dir * L / 2 : tgt.y + off;
    telegraph(b, { shape: "line", x: x0, y: y0, ang, len: L, w: o.w, t: o.warn, snd: i ? 0 : 1, glint: 0, col: o.col });
    bq(b, o.warn, () => bline(b, x0, y0, ang, o.seq, { sp: o.sp, len: o.w, life: L / o.sp + .1, dmg: b.atk * o.mult, cols: o.cols, bfx: { draw: o.draw } }));
  }
  return vert;
}

/* ================= THE HONK LORD: GOSLING BRIGADE ================= */
const dkG = b => nbs(b, () => ({ trail: [], tx: 0, ty: 0, rage: 0, init: 0 }));
// A small white goose in pixel blocks (s: whole number). Feet at (x, y), faces right unless face < 0.
function dkBird(x, y, face, t, s, white, a) {
  const W = white ? "#ffffff" : "#f2efe6", G = white ? "#ffffff" : "#c8c0b0", O = white ? "#ffffff" : "#ff9a3a", st = Math.sin(t * 12) > 0 ? 1 : 0;
  cx.save(); cx.globalAlpha *= a ?? 1; cx.translate(Math.round(x), Math.round(y)); cx.scale(face < 0 ? -s : s, s);
  const R = (c, px, py, w, h) => { cx.fillStyle = c; cx.fillRect(px, py, w, h) };
  R(O, -5 + st * 2, -3, 3, 3); R(O, 2 - st * 2, -3, 3, 3); // feet, waddling
  R(G, -10, -14, 20, 9); R(W, -10, -17, 20, 7); R(W, -13, -18, 4, 5); R(G, -6, -13, 10, 4); // body, tail, wing
  R(W, 7, -28, 5, 14); R(W, 7, -32, 8, 6); R(O, 15, -30, 5, 3); R("#2a1e36", 11, -31, 2, 2); // neck, head, beak, eye
  cx.restore();
}
EDEF.gosling = { n: "Gosling", hp: 14, atk: 6, sp: 130, r: 11, h: 32, gold: 0, ai: "melee", col: "#f2efe6", col2: "#ff9a3a", parry: true, think: dkGoslingThink, draw: dkDrawGosling };
function dkDrawGosling(e) {
  const k = e.dead ? Math.max(0, e.deadT / .45) : 1; if (k <= 0) return;
  shadow(e.x, e.y, 14, .25 * k); dkBird(e.x, e.y - e.z, e.face, e.anim, 1, e.flash > 0 || (e.nip > 0 && Math.floor(T * 16) % 2), k);
}
// Follows the goose's path (n.trail), goes for the hero when close, and nips: a 0.5 s circle, then a small bite.
function dkGoslingThink(e, dt) {
  const b = e.minion; if (!b || b.state !== "fight") return;
  const n = dkG(b); e.cd -= dt;
  if (e.nip > 0) { e.nip -= dt; if (e.nip <= 0) { areaHit(b, e.nx, e.ny, 40, .28); burst(e.nx, e.ny - 10, 5, ["#ffffff", "#ff9a3a"], 120, .25, 3); snd("swing", { rate: 1.8, vol: .3 }) } return }
  const L = myFoes(b, "gosling"), k = Math.max(0, L.indexOf(e)), tp = n.trail[n.trail.length - 1 - (k + 1) * 3] || { x: b.x - b.face * 60, y: b.y }, dh = edist(e.x, e.y, P.x, P.y);
  if (e.cd <= 0 && dh < 52 && !P.dead) { e.nip = .5; e.nx = e.x; e.ny = e.y; e.cd = 2.4; e.face = P.x < e.x ? -1 : 1; telegraph(b, { x: e.x, y: e.y, r: 40, t: .5, snd: 0, glint: 0 }); return }
  if (e.cd <= 0 && dh < 260 && !P.dead) steer(e, P.x, P.y, 135, dt); else if (dist(e.x, e.y, tp.x, tp.y) > 16) steer(e, tp.x, tp.y, 150, dt);
}
// Calls k goslings (at most 4, 5 in phase 2, +1 per extra player). A dead gosling angers the goose: its next move is held and chains a follow-up.
function dkGoslings(b, k) {
  const n = dkG(b);
  for (let i = 0; i < k; i++) {
    const q = spotNear(b.x - b.face * 90, b.y, 10, 120); if (!q) continue;
    const e = bspawn(b, "gosling", q.x, q.y, 4 + (b.phase > 1 ? 1 : 0) + coop(b), null); if (!e) break;
    e.atk = Math.round(b.atk * .25); e.cd = .9 + i * .35;
    e.onDie = x => { if (x.quiet || b.state !== "fight") return; n.rage = 1; popText(b.x, b.y - b.h - 24, "HONK!", "#ff9a3a", true); snd("boss-roar", { rate: 1.9, vol: .45 }); glow(b.x, b.y - b.h * .6, 60, "rgba(255,154,58,.8)", .3) };
  }
}
// Angry goose: the move is held (+0.3 s on its last tell, with the growl) and chains into another of `follow`.
function dkRage(def, follow) {
  const s0 = def.stages, n0 = def.next;
  def.stages = (b, a) => {
    const n = dkG(b); if (n.rage) { n.rage = 0; a.rage = 1; a.held = 1 }
    const S = s0(b, a); if (a.rage) { const i = S.findIndex((s, j) => s.tell && !(S[j + 1] || {}).tell); if (i >= 0) S[i] = Object.assign({}, S[i], { d: S[i].d + .3 * a.spd }) }
    return S;
  };
  def.next = (b, a) => a.rage ? pick(follow.filter(k => k !== a.k)) : n0 && n0(b, a);
  return def;
}
const dkHonkFx = (b, q) => { const x = b.x + Math.cos(q) * 50, y = b.y - 70; for (let i = 0; i < 3; i++) bq(b, i * .07, () => ring(x + Math.cos(q) * i * 70, y + Math.sin(q) * i * 40, 12, 70 + i * 40, "#ffe27a", .3, 5)); burst(x, y, 8, ["#ffffff", "#f2efe6"], 220, .5, 4) };
const dkGooseFall = (x, y) => { cx.save(); cx.globalAlpha = .95; dkBird(x, y, 1, T * 1.6, 3, false, 1); cx.restore() };

NB2.alias.goose = { "atk-jab": "atk-stomp", "atk-honk": "atk-bellow", "atk-wing": "atk-stomp", "atk-fly": "atk-leap", "atk-doom": "atk-ebellow", "atk-call": "cast" };
NB2.cfg.goose = {
  scale: 2, r: 46, h: 120, wcol: "rgba(255,226,122,.9)", hw: 30, hh: 12, spd: 100, phases: [.66], pace: 1, idle: [1.0, .85, .7], poise: .16,
  ms: { dormant: 700, idle: 200, move: 140 }, enrageSeq: "atk-doom", punish: ["jab", "honk"],
  phaseTxt: { 2: "THE SKY IS MINE!" },
  always: (b, dt) => {
    if (b.state !== "fight") return; const n = dkG(b);
    if (dist(b.x, b.y, n.tx, n.ty) > 26) { n.tx = b.x; n.ty = b.y; n.trail.push({ x: b.x, y: b.y }); if (n.trail.length > 60) n.trail.shift() } // the path the goslings follow
    if (!n.init) { n.init = 1; dkGoslings(b, 2) }
  },
  onPhase: b => { dkGoslings(b, 2); toastMsg("The Honk Lord takes flight!") },
  onEnrage: b => { b.nextK = "doom"; toastMsg("HONK OF DOOM!") },
  atk: {
    // Neck jab string: 2 pecks (3 from phase 2), each aimed when its own circle appears; the last one waits 0.34 s longer.
    jab: dkRage(dkChain({ seq: "atk-jab", n: b => 2 + (b.phase > 1 || b.enraged ? 1 : 0) + (coop(b) > 0 ? 1 : 0), reach: 130, r: 52, mult: [.8, .8, 1.1], t1: .38, t2: .28, gap: .26, late: .34, rec: 1.1, step: 28, rng: [0, 200], cd: 2, w: 3 }), ["honk", "wing"]),
    // Honk cone: knockback and damage, tracked until 0.2 s before. Enraged: it honks the other way a beat later (behind it).
    honk: dkRage({
      seq: "atk-honk", rng: [0, 330], cd: 3.5, w: 3,
      stages: (b, a) => { const S = stdA(b, a, .42, .36, .1, b.enraged ? .12 : .26, b.enraged ? .35 : 1.1); if (b.enraged) S.splice(3, 0, { f: S[3].f, d: .34, tell: 1, ev: "backTell" }, { f: S[2].f, d: .1, live: 1, ev: "backStrike" }); return S },
      tg: (b, a) => ({ shape: "cone", x: b.x, y: b.y - 6, ang: aimAt(a, () => dkAng(b.x, b.y)), half: .72, r: 300 }),
      strike: (b, a) => { const q = a.hq = aimAt(a, () => dkAng(b.x, b.y)); snd("boss-roar", { rate: 1.5, vol: .8 }); shake(.3); dkHonkFx(b, q); dkConeHit(b, b.x, b.y - 6, q, .72, 300, .85, 130) },
      backTell: (b, a) => { telegraph(b, { shape: "cone", x: b.x, y: b.y - 6, ang: a.hq + Math.PI, half: .72, r: 300, t: .34 / a.spd * a.tellK, snd: 0, glint: 0 }) },
      backStrike: (b, a) => { snd("boss-roar", { rate: 1.9, vol: .8 }); shake(.3); dkHonkFx(b, a.hq + Math.PI); dkConeHit(b, b.x, b.y - 6, a.hq + Math.PI, .72, 300, .85, 130) }
    }, ["jab", "wing"]),
    // Double wing buffet (two arcs), then a hop that lands on a mark.
    wing: dkRage({
      seq: "atk-wing", rng: [0, 240], cd: 4, w: 2.5,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .4, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, tell: 1, face: 1, ev: "hold" }, { f: 6, d: .1, live: 1, ev: "buf" }, { f: [3, 4], d: .3, tell: 1, face: 1, ev: "again" }, { f: 6, d: .1, live: 1, ev: "buf" }, { f: [7, 8], d: .26, tell: 1, ev: "hopTell" }, { f: [7, 8], d: .6, ev: "hop" }, { f: [9, 10, 11], d: 1.0, rec: 1 }]),
      tell: (b, a) => { a.arc = 175 }, again: (b, a) => { a.arc = 175 }, hopTell: (b, a) => { a.arc = 0 },
      buf: b => { snd("swing-heavy", { rate: .8 }); shake(.25); arcHit(b, 175, Math.PI * .56, .9); for (let i = 0; i < 8; i++) part({ x: b.x + b.face * rand(20, 150), y: b.y - rand(20, 90), vx: b.face * rand(60, 200), vy: rand(-40, 20), life: .5, size: 4, col: "#ffffff" }) },
      hop: (b, a) => { const q = ahead(.35, rand(.4, 1), 20), p = walkable(q.x, q.y) ? q : { x: BT.x, y: BT.y }; snd("jump", { rate: .8 }); bjump(b, p.x, p.y, Math.max(.4, .5 / a.spd), 80, () => { shake(.4); snd("boss-slam", { rate: 1.2 }); areaHit(b, b.x, b.y, b.r * 1.4 - 8, 1); burst(b.x, b.y - 10, 12, ["#ffffff", "#f2efe6"], 220, .4, 4) }) }
    }, ["jab", "honk"]),
    // Waddle charge: the lane tracks you until 0.15 s before it runs; the goslings follow its path.
    charge: dkRage({
      seq: "atk-charge", rng: [140, 700], cd: 5, w: 2.4,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .35, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .42, tell: 1, ev: "aim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > .15) aimLane(b, a, 520, BT) } }, { f: [6, 7, 8, 9], cyc: .09, d: 3, ev: "strike", tick: dkGooseRun }, { f: [10, 11], d: 1.1, rec: 1 }]),
      aim: (b, a) => aimLane(b, a, 520, BT), strike: () => snd("boss-roar", { rate: 1.7, vol: .5 })
    }, ["jab", "honk"]),
    // Calls the goslings (when fewer than 3 are left).
    call: {
      seq: "atk-call", rng: [0, 900], cd: 10, w: 1.6, can: b => myFoes(b, "gosling").length < 3,
      stages: () => [{ f: [0, 1, 2], d: .45, tell: 1, face: 1, ev: "tell" }, { f: [3, 4], d: .3, tell: 1, face: 1, ev: "hold" }, { f: 5, d: .15, ev: "strike" }, { f: 5, d: .3 }, { f: [4, 3], d: .9, rec: 1 }],
      strike: b => { snd("boss-roar", { rate: 1.6, vol: .5 }); ring(b.x, b.y - 60, 20, 200, "#fff0dc", .35, 5); dkGoslings(b, 2 + (b.phase > 1 ? 1 : 0) + coop(b)) }
    },
    // Phase 2: flies up, dives twice (three times enraged). The shadow follows you until 0.25 s before the goose lands on it.
    fly: {
      seq: "atk-fly", ph: 2, rng: [0, 800], cd: 8, w: 2.2,
      stages: (b, a) => { const S = [{ f: [0, 1, 2], d: .42, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, ev: "up" }]; for (let i = 0; i < (b.enraged ? 3 : 2); i++) S.push({ hide: 1, d: .95, ev: "shadow" }, { f: [6, 7], d: .22, ev: "after" }, ...(i < (b.enraged ? 2 : 1) ? [{ f: [3, 4, 5], d: .28, ev: "up" }] : [])); S.push({ f: [9, 10, 11], d: 1.2, rec: 1 }); return dkSt(b, a, S) },
      up: b => { snd("jump", { rate: .5 }); burst(b.x, b.y - 40, 12, ["#ffffff", "#f2efe6"], 260, .5, 4) },
      shadow: (b, a) => dkSky(b, a, 62, 1.1, dkGooseFall, h => { bwave(b, h.x, h.y, "fx-splash", { sp: 280, low: 1, w: 24, life: .7, dmg: b.atk * .6 }); burst(h.x, h.y - 10, 14, ["#ffffff", "#f2efe6", "#bfe6ff"], 260, .5, 4) }),
      after: (b, a) => { if (a.mk && walkable(a.mk.x, a.mk.y)) { b.x = a.mk.x; b.y = a.mk.y } }
    },
    // Enraged: HONK OF DOOM. A huge low ring (jump it), then a gosling stampede in lanes with one gap.
    doom: {
      seq: "atk-doom", can: b => b.enraged, rng: [0, 800], cd: 11, w: 4,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .5, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .5, tell: 1, face: 1, ev: "hold" }, { f: 6, d: .15, ev: "strike" }, { f: [7, 8], d: .9, ev: "follow" }, { f: [9, 10, 11], d: 3.2, rec: 1, ev: "lanes" }]),
      tg: b => ({ shape: "ring", x: b.x, y: b.y, r: 400, r0: 40, col: "255,226,122" }),
      hold: b => popText(b.x, b.y - b.h - 24, "JUMP THE RING!", "#ffe27a", true),
      strike: b => { snd("boss-roar", { rate: .5, vol: 1.2 }); shake(.8); if (!lowFx()) flash(.2, "#ffe27a"); bwave(b, b.x, b.y, "fx-honk", { sp: 380, low: 1, w: 34, life: 1.2, dmg: b.atk * 1.1 }); ring(b.x, b.y - 40, 20, 300, "#fff0dc", .4, 8); burst(b.x, b.y - 60, 26, ["#ffffff", "#f2efe6", "#ff9a3a"], 360, .7, 5) },
      lanes: b => { snd("boss-roar", { rate: 1.8, vol: .5 }); popText(b.x, b.y - b.h - 24, "STAMPEDE!", "#ff9a3a", true); dkLanes(b, { n: 7 + (coop(b) > 0 ? 1 : 0), sep: 68, w: 60, warn: .95, sp: 520, mult: .9, seq: "gos-walk", col: TG_COL, cols: ["#ffffff", "#ff9a3a"], draw: dkDrawStampede }) }
    }
  }
};
const dkDrawStampede = h => { if (h.px === undefined) return; shadow(h.px, h.py, 18, .25); dkBird(h.px, h.py, Math.cos(h.ang) < 0 ? -1 : 1, T + h.px * .01, 2, false, 1) };
function dkGooseRun(b, a, dt) {
  const r = runStep(b, a, dt, 440, 1.1, ["#f2efe6", "#c8c0b0"]); if (r === "parry") return endAct(b, true);
  if (r === "wall" || a.st > 1.2) jumpStage(b, a, 3);
}

/* ================= THE GLASS WIDOW: GLASS THREADS ================= */
const dkW = b => nbs(b, () => ({ th: [], shim: 0, hatchT: 9 }));
EDEF.anchor = { n: "Anchor", hp: 3, atk: 0, sp: 0, r: 14, h: 44, gold: 0, ai: "anchor", col: "#c89a4a", col2: "#ffe0a0", parry: false, think: dkStill, draw: dkDrawAnchor };
EDEF.glassling = { n: "Glassling", hp: 16, atk: 6, sp: 125, r: 12, h: 30, gold: 0, ai: "melee", col: "#c89a4a", col2: "#ffe0a0", parry: true, draw: dkDrawGlassling };
function dkStill(e) { e.x = e.ax ?? e.x; e.y = e.ay ?? e.y; e.kx = e.ky = 0 } // anchors and candles never move
function dkDrawAnchor(e) {
  const k = e.dead ? Math.max(0, e.deadT / .45) : 1; if (k <= 0) return; shadow(e.x, e.y, 14, .25 * k);
  const x = Math.round(e.x), y = Math.round(e.y), w = e.flash > 0;
  cx.save(); cx.globalAlpha = k; cx.fillStyle = w ? "#ffffff" : "#c89a4a"; cx.beginPath(); cx.moveTo(x - 10, y); cx.lineTo(x, y - 42); cx.lineTo(x + 10, y); cx.closePath(); cx.fill();
  cx.fillStyle = w ? "#ffffff" : "#ffe0a0"; cx.beginPath(); cx.moveTo(x - 3, y - 4); cx.lineTo(x, y - 36); cx.lineTo(x + 3, y - 4); cx.closePath(); cx.fill();
  cx.strokeStyle = "#2a1e36"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x - 10, y); cx.lineTo(x, y - 42); cx.lineTo(x + 10, y); cx.closePath(); cx.stroke();
  if (e.hp <= 2) { cx.beginPath(); cx.moveTo(x - 4, y - 14); cx.lineTo(x + 2, y - 22); cx.lineTo(x - 2, y - 28); cx.stroke() } if (e.hp <= 1) { cx.beginPath(); cx.moveTo(x + 4, y - 8); cx.lineTo(x - 1, y - 16); cx.stroke() }
  if (Math.floor(T * 2 + e.x * .1) % 3 === 0) { cx.fillStyle = "#ffffff"; cx.fillRect(x - 1, y - 40, 3, 7); cx.fillRect(x - 3, y - 38, 7, 3) } // glint
  cx.restore();
}
function dkDrawGlassling(e) {
  const k = e.dead ? Math.max(0, e.deadT / .45) : 1; if (k <= 0) return; shadow(e.x, e.y, 16, .25 * k);
  const x = Math.round(e.x), y = Math.round(e.y - e.z), w = e.flash > 0 || (e.st === "wind" && Math.floor(T * 16) % 2), s = Math.sin(e.anim * 14) * 3;
  cx.save(); cx.globalAlpha = k; cx.strokeStyle = "#2a1e36"; cx.lineWidth = 3;
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { cx.beginPath(); cx.moveTo(x + sd * 6, y - 12); cx.lineTo(x + sd * (16 + i * 3), y - 22 + i * 4 + (i % 2 ? s : -s)); cx.lineTo(x + sd * (22 + i * 3), y - 4); cx.stroke() }
  dkR(w ? "#ffffff" : "#c89a4a", x - 9, y - 22, 18, 14); dkR(w ? "#ffffff" : "#ffe0a0", x - 4, y - 18, 8, 6); dkR("#8a6a2a", x + (e.face > 0 ? 7 : -13), y - 20, 6, 6); cx.restore();
}
// An anchor spike (a foe with 3 HP: any hit takes 1) or, where nothing can stand, an arena point.
function dkAnchor(b, x, y) {
  const e = bspawn(b, "anchor", x, y, 8, null); if (!e) return { x, y, pt: 1 };
  e.ax = x; e.ay = y; e.dmgMul = () => 0;
  e.onDie = q => { dkCut(b, q); if (!q.quiet) { snd("ice-shatter", { rate: 1.3, vol: .6 }); popText(q.x, q.y - 50, "CUT!", "#ffe0a0", true); burst(q.x, q.y - 20, 10, ["#ffe0a0", "#ffffff", "#c89a4a"], 220, .4, 4) } };
  return e;
}
const dkCut = (b, e) => { const n = b.nb; if (n) n.th = n.th.filter(t => t.a !== e && t.c !== e) };
function dkDrop(b, t) { const n = dkW(b); for (const e of [t.a, t.c]) if (!e.pt && !e.dead && !n.th.some(o => o !== t && (o.a === e || o.c === e))) { e.dead = true; e.deadT = 0; e.quiet = 1 } }
function dkLay(b, A, B) {
  const n = dkW(b); while (n.th.length >= 3 + coop(b)) dkDrop(b, n.th.shift());
  n.th.push({ a: dkAnchor(b, A.x, A.y), c: dkAnchor(b, B.x, B.y), t: 0 }); snd("ice-shatter", { rate: 1.6, vol: .5 }); shake(.2);
  for (const p of [A, B]) burst(p.x, p.y - 12, 8, ["#ffe0a0", "#ffffff"], 160, .3, 4);
}
// The two ends of a thread laid through the target: random angle fixed at the tell, pulled in where the ground does not allow an anchor.
function dkThreadPts(b, a) {
  const c = aimAt(a, () => ({ x: BT.x, y: BT.y })), q = a.rot ?? 0;
  return [1, -1].map(s => { let d = 210; while (d > 60 && !walkable(c.x + Math.cos(q) * d * s, c.y + Math.sin(q) * d * s * .8)) d -= 30; return { x: c.x + Math.cos(q) * d * s, y: c.y + Math.sin(q) * d * s * .8 } });
}
// A glass shard falls on a growing shadow; track: the shadow follows the target until 0.25 s before it lands.
function dkShard(b, x, y, track) {
  const L = .95, tgt = BT;
  const m = bmark(b, x, y, 52, L, h => { shake(.3); snd("ice-shatter", { rate: .9, vol: .6 }); areaHit(b, h.x, h.y, 52, .9); ring(h.x, h.y - 6, 10, 70, "#ffe0a0", .3, 5); burst(h.x, h.y - 10, 14, ["#ffe0a0", "#ffffff", "#c89a4a"], 260, .45, 4) }, "255,70,70");
  if (track) m.at = h => { if (h.life - h.t > .25 && !tgt.dead) { h.x = lerp(h.x, tgt.x, .12); h.y = lerp(h.y, tgt.y, .12) } };
  BFX.push({ id: b.id, x, y, t: 0, life: L, vx: 0, vy: 0, owner: b, follow: e => { e.x = m.x; e.y = m.y }, draw: e => { const y0 = e.y - 520 * (1 - e.t / L), x0 = Math.round(e.x); cx.fillStyle = "#ffe0a0"; cx.beginPath(); cx.moveTo(x0 - 7, y0 - 40); cx.lineTo(x0 + 7, y0 - 40); cx.lineTo(x0, y0); cx.closePath(); cx.fill(); dkR("#ffffff", x0 - 2, y0 - 36, 3, 22) } });
}
function dkBind(b) {
  popText(P.x, P.y - 90, "WEBBED!", "#ffe0a0", true); snd("boss-roar", { rate: 1.5, vol: .5 });
  pinHero(b, { dur: 2.4, need: 7, web: 1, done: () => { shake(.4); holdHit(b, 1.0) } }); // not freed in time: she bites
}
function dkWidowTick(b, dt) {
  if (b.state !== "fight") return; const n = dkW(b); dkHold(b); n.shim = Math.max(0, n.shim - dt);
  for (const t of n.th.slice()) { t.t += dt; if (t.t > 20) { n.th.splice(n.th.indexOf(t), 1); dkDrop(b, t) } }
  for (const t of n.th) if (P.z < 10 && !P.dead && segDist(P.x, P.y, t.a.x, t.a.y, t.c.x, t.c.y) < 16) { P.mud = Math.min(P.mud, .55); if (Math.random() < .2) part({ x: P.x + rand(-10, 10), y: P.y - 4, vy: -30, life: .3, size: 3, col: "#ffe0a0" }) } // threads are sticky
  if (b.phase > 2 && b.mode !== "phase" && (n.hatchT -= dt) <= 0) { n.hatchT = 9; if (n.th.length && myFoes(b, "glassling").length < 4) { const t = pick(n.th), k = rand(.25, .75); dkHatch(b, lerp(t.a.x, t.c.x, k), lerp(t.a.y, t.c.y, k)) } }
}
function dkHatch(b, x, y) { const e = bspawn(b, "glassling", x, y, 6, null); if (e) { e.atk = Math.round(b.atk * .25); e.cd = .8; ring(x, y - 6, 6, 40, "#ffe0a0", .3, 4) } }
function dkWidowGround(b) {
  const n = b.nb; if (!n) return;
  for (const t of n.th) {
    const g = Math.min(1, t.t / .3), x0 = t.a.x, y0 = t.a.y - 10, x1 = lerp(x0, t.c.x, g), y1 = lerp(y0, t.c.y - 10, g), sh = n.shim > 0;
    cx.save(); cx.strokeStyle = "rgba(40,24,10,.5)"; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(x0, y0 + 10); cx.lineTo(x1, y1 + 10); cx.stroke();
    cx.strokeStyle = sh && Math.floor(T * 20) % 2 ? "#ffffff" : "#ffe0a0"; cx.lineWidth = sh ? 5 : 3; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
    for (let i = 0; i < 3; i++) { const k = (T * .5 + i / 3 + t.t * .1) % 1; dkR("#ffffff", lerp(x0, x1, k) - 2, lerp(y0, y1, k) - 2, 5, 5) } // glints sliding along it
    for (const e of [t.a, t.c]) if (e.pt) { dkR("#c89a4a", e.x - 6, e.y - 4, 12, 6); dkR("#ffe0a0", e.x - 2, e.y - 22, 5, 20) } // arena point
    cx.restore();
  }
}
function dkWidowOverlay(b) {
  const s = P.pinS; if (!s || s.b !== b || !s.web) return; cx.save(); cx.strokeStyle = "rgba(255,240,200,.9)"; cx.lineWidth = 2;
  for (let i = 0; i < 7; i++) { const q = i * .9 + 1.2; cx.beginPath(); cx.moveTo(P.x + Math.cos(q) * 26, P.y - 24 + Math.sin(q) * 34); cx.lineTo(P.x - Math.cos(q + 1.1) * 26, P.y - 24 - Math.sin(q + 1.1) * 34); cx.stroke() }
  cx.beginPath(); cx.ellipse(P.x, P.y - 24, 26, 34, 0, 0, 6.283); cx.stroke(); cx.restore();
}
NB2.alias.widow = { "atk-stab": "atk-mark", "atk-thread": "atk-eggs", "atk-pluck": "atk-boomerang", "atk-rain": "atk-eggs", "atk-pounce": "atk-flit", "atk-cocoon": "atk-eggs", "atk-flip": "atk-enrage" };
NB2.cfg.widow = {
  scale: 2, r: 54, h: 120, wcol: "rgba(255,224,160,.9)", hw: 36, hh: 14, spd: 110, phases: [.66, .33], pace: 1, idle: [1.0, .8, .55], poise: .14,
  ms: { dormant: 700, idle: 200, move: 140 }, enrageSeq: "atk-flip", punish: ["stab"],
  phaseTxt: { 2: "THE WEB WIDENS", 3: "THE HOURS TURN" },
  always: (b, dt) => dkWidowTick(b, dt), ground: dkWidowGround, overlay: dkWidowOverlay,
  onPhase: (b, n) => { if (n === 3) b.nextK = "flip" },
  atk: {
    // Leg stab string: 2 stabs (3 from phase 2); each circle appears 0.26 s before its stab, the last waits 0.32 s longer.
    stab: dkChain({ seq: "atk-stab", n: b => 2 + (b.phase > 1 ? 1 : 0), reach: 150, r: 52, mult: [.7, .7, 1.1], t1: .38, t2: .3, gap: .26, late: .32, rec: 1.2, step: 30, rng: [0, 230], cd: 2, w: 3 }),
    // Thread shot: a thread pinned between two anchor spikes is laid through where you stand (tracked, then fixed). At most 3 (+1 per extra player). Crossing a thread slows you.
    thread: {
      seq: "atk-thread", rng: [100, 800], cd: 5, w: 3, stages: (b, a) => stdA(b, a, .4, .45, .12, .3, 1.1),
      tell: (b, a) => { a.rot = rand(0, 3.14) },
      tg: (b, a) => { const p = dkThreadPts(b, a); return [{ shape: "line", x: p[0].x, y: p[0].y, x1: p[1].x, y1: p[1].y, w: 16, col: "255,224,160" }, { shape: "circle", x: p[0].x, y: p[0].y, r: 34 }, { shape: "circle", x: p[1].x, y: p[1].y, r: 34 }] },
      strike: (b, a) => { snd("arrow-shoot", { rate: .8 }); const p = dkThreadPts(b, a); dkLay(b, p[0], p[1]) }
    },
    // Pluck: every thread shimmers for 0.6 s (the danger line), then hits along its whole length. Break an anchor to cut its thread.
    pluck: {
      seq: "atk-pluck", rng: [0, 1000], cd: 7, w: 3, can: b => dkW(b).th.length > 0, next: b => b.phase > 2 && Math.random() < .3 ? "rain" : null, stages: (b, a) => stdA(b, a, .4, .62, .1, .3, 1.3),
      tg: b => dkW(b).th.map(t => ({ shape: "line", x: t.a.x, y: t.a.y, x1: t.c.x, y1: t.c.y, w: 48, col: "255,224,160", snd: 0 })),
      hold: b => { dkW(b).shim = .75; snd("telegraph", { rate: 1.6 }) },
      strike: b => { shake(.4); snd("charged-slash", { rate: 1.6, vol: .6 }); for (const t of dkW(b).th) { linger(b, .3, () => segHit(b, t.a.x, t.a.y, t.c.x, t.c.y, 24, .9)); for (let i = 0; i < 6; i++) { const k = rand(0, 1); sparks(lerp(t.a.x, t.c.x, k), lerp(t.a.y, t.c.y, k) - 10, 3, ["#ffffff", "#ffe0a0"], 200) } } }
    },
    // Glass rain: shards fall on growing shadows around you; the last one follows you until 0.25 s before it lands.
    rain: {
      seq: "atk-rain", rng: [0, 800], cd: 6, w: 2.4, multi: 1, stages: (b, a) => stdA(b, a, .42, .4, .12, .5, 1.1),
      strike: b => { snd("ice-shatter", { rate: .8, vol: .6 }); const n = nPh(b, [5, 6, 8]); for (let i = 0; i < n; i++) bq(b, i * .17, () => { const last = i === n - 1, q = last ? { x: BT.x, y: BT.y } : spotNear(BT.x, BT.y, 60, 240); if (q) dkShard(b, q.x, q.y, last) }) }
    },
    // Pounce: the landing circle tracks you until 0.2 s before; it lands legs-first with a low shard ring to jump (phase 3: sometimes twice).
    pounce: {
      seq: "atk-pounce", rng: [180, 720], cd: 5, w: 2.6, next: b => b.phase > 2 && Math.random() < .35 ? "pounce" : null, stages: (b, a) => stdA(b, a, .42, .42, .1, .3, 1.2),
      tg: (b, a) => { const q = aimAt(a, () => ahead(.35, .5)); return { shape: "circle", x: q.x, y: q.y, r: 80 } },
      strike: (b, a) => { const q = aimAt(a, () => ahead(.35, .5)), p = walkable(q.x, q.y) ? q : { x: BT.x, y: BT.y }; snd("jump", { rate: .6 });
        bjump(b, p.x, p.y, Math.max(.38, .45 / a.spd), 120, () => { shake(.55); snd("boss-slam"); areaHit(b, b.x, b.y, 80, 1.2); bwave(b, b.x, b.y, "fx-shard", { sp: 300, low: 1, w: 26, life: 1.0, dmg: b.atk * .6 }); burst(b.x, b.y - 10, 16, ["#ffe0a0", "#ffffff", "#c89a4a"], 280, .5, 4) }, 1) }
    },
    // Phase 2: cocoon spit. A purple silk ball (roll through it): caught = webbed, mash attack to escape or she bites. Extra players: a fan of three.
    cocoon: {
      seq: "atk-cocoon", ph: 2, rng: [200, 800], cd: 8, w: 2.4, stages: (b, a) => stdA(b, a, .45, .4, .12, .3, 1.5),
      tg: (b, a) => { const s = dkFront(b, a), q = aimAt(a, () => Math.atan2(BT.y - 24 - s.y, BT.x - s.x)); return (coop(b) ? [-.28, 0, .28] : [0]).map(o => ({ shape: "line", x: s.x, y: s.y + 24, ang: q + o, len: 520, w: 44, col: "190,90,255", snd: 0 })) },
      strike: (b, a) => { const s = dkFront(b, a), q = aimAt(a, () => Math.atan2(BT.y - 24 - s.y, BT.x - s.x)); snd("spore-burst", { rate: .8 });
        for (const o of coop(b) ? [-.28, 0, .28] : [0]) bshot(b, "fx-cocoon", s.x, s.y, q + o, 430, { r: 17, reflect: false, dmg: b.atk * .4, life: 1.5, onHit: () => dkBind(b) }) }
    },
    // Phase 3, once (from onPhase): the hourglass flips. A low ring to jump, and glasslings hatch along every thread.
    flip: {
      seq: "atk-flip", rng: [0, 0], w: 0, can: () => false,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2, 3], d: .9, ev: "up" }, { f: [4, 5, 6], d: .7, ev: "go" }, { f: [7, 8], d: .5 }, { f: [9, 10, 11], d: 1.0, rec: 1 }]),
      up: (b, a) => { popText(b.x, b.y - b.h - 24, "THE HOURGLASS TURNS", "#ffe0a0", true); telegraph(b, { shape: "ring", x: b.x, y: b.y, r: 340, r0: 50, col: "255,226,122", t: a.stages[a.si].d / a.spd, snd: 0, glint: 0 }); for (const t of dkW(b).th) t.t = Math.max(t.t, .3) },
      go: b => { shake(.7); snd("boss-roar", { rate: 1.1, vol: .8 }); bwave(b, b.x, b.y, "fx-shard", { sp: 340, low: 1, w: 28, life: 1.1, dmg: b.atk * .7 }); dkW(b).shim = .6;
        for (const t of dkW(b).th) for (const k of [.33, .66]) dkHatch(b, lerp(t.a.x, t.c.x, k), lerp(t.a.y, t.c.y, k)) }
    }
  }
};

/* ================= THE PENITENT ASHKNIGHT: CHAIN OF PENANCE ================= */
const dkA = b => nbs(b, () => ({ chain: 1, R: 270 }));
function dkLink(x0, y0, x1, y1) { const d = dist(x0, y0, x1, y1), n = Math.max(1, Math.floor(d / 12)); for (let i = 0; i < n; i++) { const k = (i + .5) / n; dkR(i % 2 ? "#6a6466" : "#9a8e9a", lerp(x0, x1, k) - 3, lerp(y0, y1, k) - 3, 6, 6) } }
function dkAshTick(b) {
  if (b.state !== "fight") return; const n = dkA(b); dkHold(b);
  if (n.chain) { const d = dist(b.x, b.y, b.hx, b.hy); if (d > n.R) { b.x = b.hx + (b.x - b.hx) * n.R / d; b.y = b.hy + (b.y - b.hy) * n.R / d } } // he cannot walk past the chain
}
function dkChainDraw(b) {
  const n = b.nb; if (!n) return; const x = Math.round(b.hx), y = Math.round(b.hy);
  if (n.chain) { cx.save(); cx.strokeStyle = "rgba(20,6,16,.4)"; cx.lineWidth = 7; cx.beginPath(); cx.ellipse(x, y, n.R, n.R * .6, 0, 0, 6.283); cx.stroke(); cx.strokeStyle = "rgba(255,138,58,.55)"; cx.lineWidth = 3; cx.setLineDash([16, 10]); cx.stroke(); cx.restore(); dkLink(x, y - 20, b.x, b.y - 100) } // the radius he cannot pass, and the chain to his collar
  shadow(x, y, 28, .35); dkR(n.chain ? "#4a4650" : "#3a3640", x - 16, y - 26, 32, 26); dkR("#6a6466", x - 12, y - 30, 24, 8); dkR("#ff8a3a", x - 4, y - 18, 8, 5 + Math.sin(T * 6) * 2); if (!n.chain) dkR("#1a1220", x - 2, y - 30, 4, 30); // the anchor stone, coals glowing (cracked once he is free)
}
function dkAshOverlay(b) { for (const p of PROJ) if (p.from === b && p.hook) dkLink(b.x, b.y - 90, p.x, p.y - 20); const s = P.pinS; if (s && s.b === b && s.chain) dkLink(b.x, b.y - 90, P.x, P.y - 24) }
// The hook caught the hero: pulled to the knight in 0.45 s, held, then a slam (mash attack to break free first).
function dkYank(b) {
  popText(P.x, P.y - 90, "CAUGHT!", "#ff7a5a", true); snd("boss-roar", { rate: 1.1, vol: .5 });
  pinHero(b, { dur: 1.15, need: 5, chain: 1,
    hold: s => { const q = Math.atan2(P.y - b.y, P.x - b.x), tx = b.x + Math.cos(q) * 80, ty = b.y + Math.sin(q) * 80;
      if (s.t < .45) { const d = dist(P.x, P.y, tx, ty); if (d > 4) moveEnt(P, (tx - P.x) / d * Math.min(d, 800 * (1 / 60)), (ty - P.y) / d * Math.min(d, 800 * (1 / 60))) }
      else if (!s.tg) { s.tg = 1; telegraph(b, { x: tx, y: ty, r: 92, t: s.dur - .45, snd: 1, glint: 0 }); s.sx = tx; s.sy = ty } },
    done: s => { bImpact(b, s.sx ?? b.x, s.sy ?? b.y, 1.2); holdHit(b, 1.3) } });
}
function dkPray(b, a, dt) {
  if ((a.ht -= dt) <= 0) { a.ht = .5; const h = Math.round(b.mhp * .015); b.hp = Math.min(b.mhp, b.hp + h); b.lastHp = b.hp; a.healed += h; if (window.NET) NET.heal(b, h); popText(b.x, b.y - b.h - 10, "+" + h, "#7dffb0", true); burst(b.x, b.y - 60, 6, ["#7dffb0", "#ffffff"], 90, .6, 4) }
  if (a.p0 + a.healed - b.hp > b.mhp * .05) { popText(b.x, b.y - b.h - 20, "PRAYER BROKEN!", "#ffe27a", true); snd("boss-slam", { rate: .8, vol: .7 }); b.stagger = 1.4; if (window.NET) NET.stg(b, 1.4); endAct(b, true) } // enough damage: it falls over
}
function dkWhirl(b, a, dt) {
  const q = Math.atan2(BT.y - b.y, BT.x - b.x); moveEnt(b, Math.cos(q) * 150 * dt, Math.sin(q) * 150 * dt); b.face = BT.x < b.x ? -1 : 1;
  if (a.ring) { a.ring.x = b.x; a.ring.y = b.y; a.ring.t = Math.min(a.ring.t, .4) } // the ring stays on the ground around him
  if ((a.hT = (a.hT || 0) - dt) <= 0 && edist(b.x, b.y, P.x, P.y) < 235) { a.hT = .6; hurtPlayer(b.atk * .8, b) }
  if (Math.random() < .7) { const g = rand(0, 6.283); part({ x: b.x + Math.cos(g) * 220, y: b.y - 40 + Math.sin(g) * 130, vx: -Math.sin(g) * 200, vy: Math.cos(g) * 120, life: .3, size: 5, col: pick(["#ffb86a", "#ff5a2a"]), add: 1 }) }
}
function dkDash(b, a, dt) {
  const r = runStep(b, a, dt, 860, 1.15, ["#9a8e9a", "#ffb86a"]); if (r === "parry") return endAct(b, true);
  a.dd = (a.dd || 0) + 860 * dt; if (r === "wall" || a.dd >= 480) jumpStage(b, a, 3);
}
const dkAshSpot = (b, a) => aimAt(a, () => { const d = dist(b.x, b.y, BT.x, BT.y), k = Math.min(1, 340 / Math.max(1, d)); return { x: b.x + (BT.x - b.x) * k, y: b.y + (BT.y - b.y) * k } });
NB2.alias.ashknight = { "atk-flail": "atk-cleave", "atk-thrust": "atk-lunge", "atk-smoke": "atk-toss", "atk-yank": "atk-vault", "atk-pray": "atk-forge", "atk-break": "atk-fuse", "atk-whirl": "atk-cleave" };
NB2.cfg.ashknight = {
  scale: 2, r: 44, h: 160, wcol: "rgba(255,138,58,.9)", hw: 28, hh: 12, spd: 90, phases: [.66, .33], pace: .95, idle: [1.0, .85, .6], poise: .14, noClose: 1,
  ms: { dormant: 700, idle: 220, move: 150 }, enrageSeq: "atk-break", punish: ["thrust"],
  phaseTxt: { 2: "THE CHAIN STRAINS", 3: "UNCHAINED!" },
  dmgMul: b => b.act && b.act.k === "pray" ? 1.3 : 1, // kneeling: open to a punish
  always: (b, dt) => dkAshTick(b, dt), ground: dkChainDraw, overlay: dkAshOverlay,
  onPhase: (b, n) => { if (n === 3) { const s = dkA(b); s.chain = 0; b.nextK = "break"; for (let i = 0; i < 10; i++) { const k = rand(0, 1); part({ x: lerp(b.hx, b.x, k), y: lerp(b.hy, b.y - 100, k), vx: rand(-160, 160), vy: -rand(60, 200), g: 700, life: .9, size: 6, col: "#9a8e9a" }) } } },
  atk: {
    // Wide censer flail: a 160 degree arc far beyond his chain; two timings (held).
    flail: {
      seq: "atk-flail", rng: [0, 340], cd: 3, w: 3, held: .35, next: b => b.phase > 2 && Math.random() < .35 ? "slam" : null, stages: (b, a) => stdA(b, a, .46, .4, .12, .22, 1.3),
      tell: (b, a) => { a.arc = 255; a.arcK = .9 },
      strike: b => { snd("swing-heavy", { rate: .6 }); shake(.45); arcHit(b, 255, 1.4, 1.15); for (let i = 0; i < 16; i++) { const g = (b.face > 0 ? 0 : Math.PI) + rand(-1.3, 1.3); part({ x: b.x + Math.cos(g) * 230, y: b.y - 20 + Math.sin(g) * 140, vx: Math.cos(g) * 120, vy: Math.sin(g) * 60, life: .3, size: 5, col: pick(["#ffb86a", "#ff5a2a", "#ffffff"]), add: 1 }) } }
    },
    // Overhead flail slam on a tracked spot (up to 340 px away), leaving an ember pool.
    slam: {
      seq: "atk-slam", rng: [60, 520], cd: 4, w: 3, held: .35, stages: (b, a) => stdA(b, a, .48, .42, .1, .25, 1.4),
      tg: (b, a) => { const q = dkAshSpot(b, a); return { shape: "circle", x: q.x, y: q.y, r: 92 } },
      strike: (b, a) => { const q = dkAshSpot(b, a); snd("boss-slam", { rate: .7 }); bImpact(b, q.x, q.y, 1.1); areaHit(b, q.x, q.y, 92, 1.3); bpool(b, q.x, q.y, null, 70, 4, b.atk * .3, { fill: "rgba(255,110,40,.5)", cols: ["#ffb86a", "#ff5a2a"], bfx: null, lava: 1, delay: .3 }); if (b.enraged) bwave(b, q.x, q.y, "fx-ring", { sp: 300, low: 1, w: 24, life: .8, dmg: b.atk * .6 }) }
    },
    // Sword thrust, three steps forward, the last one delayed.
    thrust: dkChain({ seq: "atk-thrust", n: 3, reach: 160, r: 46, mult: [.7, .7, 1.2], t1: .4, t2: .28, gap: .26, late: .38, rec: 1.2, step: 56, rng: [0, 300], cd: 2.5, w: 3 }),
    // Censer smoke: clouds settle around you (the first on you) and burn whoever stands in them.
    smoke: {
      seq: "atk-smoke", rng: [0, 600], cd: 7, w: 2.2, multi: 1, stages: (b, a) => stdA(b, a, .45, .45, .12, .5, 1.3), tell: (b, a) => { a.q0 = rand(0, 6.283) },
      tg: (b, a) => dkSmokeSpots(b, a).map(p => ({ shape: "circle", x: p.x, y: p.y, r: 78 })),
      strike: (b, a) => { snd("fire-breath", { rate: .6, vol: .5 }); for (const p of dkSmokeSpots(b, a)) { bpool(b, p.x, p.y, null, 74, 6, b.atk * .22, { fill: "rgba(150,140,150,.55)", cols: ["#9a8e9a", "#ffb86a"], bfx: null, delay: .45 }); burst(p.x, p.y - 20, 10, ["#9a8e9a", "#cfc4cf"], 90, .6, 8) } }
    },
    // Phase 1-2: chain yank. A purple hook flies along the lane; caught = pulled in 0.45 s, then a slam (mash to break free).
    yank: {
      seq: "atk-yank", until: 2, rng: [120, 560], cd: 8, w: 2.4, stages: (b, a) => stdA(b, a, .46, .42, .1, .3, 1.5),
      tg: (b, a) => { const p = dkFront(b, a); return { shape: "line", x: p.x, y: p.y + 24, ang: aimAt(a, () => Math.atan2(BT.y - 24 - p.y, BT.x - p.x)), len: 540, w: 44, col: "190,90,255" } },
      strike: (b, a) => { const p = dkFront(b, a), q = aimAt(a, () => Math.atan2(BT.y - 24 - p.y, BT.x - p.x)); snd("swing-heavy", { rate: 1.3 }); const h = bshot(b, "fx-hook", p.x, p.y, q, 900, { r: 14, reflect: false, dmg: b.atk * .5, life: .62, onHit: () => dkYank(b) }); if (h) h.hook = 1 }
    },
    // Phase 1-2: kneels and prays: +3 % max HP per s for 2.5 s, unless 5 % max HP of damage or a poise break stops it. He takes +30 % while kneeling.
    pray: {
      seq: "atk-pray", until: 2, rng: [0, 900], cd: 18, w: 2, can: b => b.hp < b.mhp * .93,
      stages: () => [{ f: [0, 1], d: .5, ev: "kneel" }, { f: [0, 1, 2, 3, 4, 5], cyc: .18, d: 2.5, ev: "prayGo", tick: dkPray }, { f: [5, 4], d: .7, rec: 1 }],
      kneel: b => { snd("boss-tell", { rate: .6 }); popText(b.x, b.y - b.h - 20, "HE PRAYS", "#7dffb0", true) },
      prayGo: (b, a) => { a.p0 = b.hp; a.healed = 0; a.ht = .2; popText(b.x, b.y - b.h - 40, "BREAK HIM!", "#ffe27a", true); glow(b.x, b.y - 70, 90, "rgba(125,255,176,.6)", .5) }
    },
    // Phase 3 (from onPhase): the chain breaks. Roar, then a low ring to jump.
    break: {
      seq: "atk-break", rng: [0, 0], w: 0, can: () => false,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .5, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .45, tell: 1, face: 1, ev: "hold" }, { f: 6, d: .15, ev: "strike" }, { f: [7, 8], d: .4 }, { f: [9, 10, 11], d: 1.1, rec: 1 }]),
      tg: b => ({ shape: "ring", x: b.x, y: b.y, r: 380, r0: 40, col: "255,226,122" }),
      strike: b => { snd("boss-roar", { rate: .55, vol: 1.1 }); shake(.9); bwave(b, b.x, b.y, "fx-ring", { sp: 360, low: 1, w: 32, life: 1.3, dmg: b.atk * .9 }); burst(b.x, b.y - 90, 24, ["#9a8e9a", "#ffb86a", "#ffffff"], 340, .7, 6) }
    },
    // Phase 3: whirling flail walk toward you (the ring around him is the danger), then he staggers.
    whirl: {
      seq: "atk-whirl", ph: 3, rng: [100, 700], cd: 8, w: 3,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .45, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, tell: 1, face: 1, ev: "hold" }, { f: [6, 7, 8, 9], cyc: .08, d: 2.2, ev: "spin", tick: dkWhirl }, { f: [10, 11], d: 1.2, rec: 1, ev: "stop" }]),
      tg: b => ({ shape: "circle", x: b.x, y: b.y, r: 235, col: "255,120,40" }),
      spin: (b, a) => { snd("boss-roar", { rate: 1.3, vol: .5 }); a.ring = telegraph(b, { x: b.x, y: b.y, r: 235, t: 1, snd: 0, glint: 0, col: "255,120,40" }) },
      stop: (b, a) => { if (a.ring) a.ring.t = a.ring.life }
    },
    // Phase 3: chain dash (gap closer): a lane tracked until 0.15 s before, then a 480 px dash.
    cdash: {
      seq: "atk-yank", ph: 3, rng: [380, 1100], cd: 5, w: 3,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .36, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, tell: 1, ev: "aim", tick: (b, a) => { if (a.stages[a.si].d / a.spd * a.tellK - a.st > .15) aimLane(b, a, 480, BT) } }, { f: 6, d: 1, ev: "strike", tick: dkDash }, { f: [9, 10, 11], d: 1.1, rec: 1 }]),
      aim: (b, a) => aimLane(b, a, 480, BT), strike: () => snd("dash", { rate: .6, vol: .8 })
    }
  }
};
function dkSmokeSpots(b, a) {
  const c = aimAt(a, () => ({ x: BT.x, y: BT.y })), n = nPh(b, [3, 4, 5]), q = a.q0 ?? 0, L = [c];
  for (let i = 1; i < n; i++) { const g = q + i / (n - 1) * 6.283; L.push({ x: c.x + Math.cos(g) * 125, y: c.y + Math.sin(g) * 125 * .75 }) }
  return L;
}

/* ================= THE PALE HIEROPHANT: CANDLES OF THE VIGIL ================= */
const dkH = b => nbs(b, () => ({ c: [], hitAt: -9, lh: 0, acc: 0, pend: 0, ft: 1, pt: 3, tot: 0, heal: 0, riteT: 7, rite: null, relT: 22, init: 0 }));
EDEF.candle = { n: "Candle", hp: 3, atk: 0, sp: 0, r: 16, h: 52, gold: 0, ai: "anchor", col: "#e8eef6", col2: "#ffe27a", parry: false, think: dkStill, draw: dkDrawCandle };
const dkLit = c => !!(c.e && !c.e.dead);
function dkDrawCandle(e) {
  const x = Math.round(e.x), y = Math.round(e.y), w = e.flash > 0;
  if (e.dead) { if (e.deadT > 0 && Math.random() < .5) part({ x, y: y - 56, vy: -40, life: .8, size: 6, col: "#9aa8b8", a: .5 }); return } // snuffed: a wisp of smoke (the stub is drawn on the ground)
  shadow(x, y, 16, .3); dkR(w ? "#ffffff" : "#8a94a8", x - 9, y - 6, 18, 6); dkR(w ? "#ffffff" : "#e8eef6", x - 6, y - 38, 12, 32); dkR("#c6d2e2", x + 2, y - 38, 4, 32);
  const f = 8 + e.hp * 4, fl = Math.sin(T * 14 + e.x) * 2;
  cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(x, y - 46, 30 + e.hp * 8, "rgba(255,226,122,.5)"); cx.restore();
  dkR("#ffb86a", x - 4 + fl * .5, y - 40 - f, 8, f); dkR("#ffe27a", x - 2 + fl * .5, y - 38 - f * .8, 4, f * .7); dkR("#ffffff", x - 1 + fl * .5, y - 38 - f * .4, 2, f * .3);
  for (let i = 0; i < 3; i++) dkR(i < e.hp ? "#ffe27a" : "#3a3a4a", x - 12 + i * 9, y + 5, 6, 4); // HP pips
}
function dkRelight(b, all) {
  const n = dkH(b);
  for (const c of n.c) if (!dkLit(c) && (all || c === all)) dkLight(b, c);
}
function dkLight(b, c) {
  const e = bspawn(b, "candle", c.x, c.y, 6, null); if (!e) return; c.e = e; e.ax = c.x; e.ay = c.y; e.dmgMul = () => 0;
  e.onDie = q => { if (q.quiet) return; snd("ice-shatter", { rate: 1.8, vol: .5 }); popText(q.x, q.y - 70, "SNUFFED", "#bfe6ff", true); burst(q.x, q.y - 40, 10, ["#9aa8b8", "#ffffff"], 120, .5, 4) };
}
function dkHierTick(b, dt) {
  if (b.state !== "fight") return; const n = dkH(b);
  if (!n.init) { n.init = 1; n.lh = b.hp; for (let k = 0; k < 4; k++) { const q = Math.PI / 4 + k * Math.PI / 2; let x = b.hx + Math.cos(q) * 300, y = b.hy + Math.sin(q) * 225; if (!walkable(x, y)) { const s = spotNear(b.hx, b.hy, 200, 320); if (s) { x = s.x; y = s.y } } const c = { x, y, e: null }; n.c.push(c); dkLight(b, c) } }
  const lit = n.c.filter(dkLit).length;
  if (b.hp < n.lh - .5) n.hitAt = b.clock; // damage resets the vigil's healing
  n.heal = lit > 0 && b.clock - n.hitAt > 3 && b.mode !== "phase" && b.hp < b.mhp ? 1 : 0;
  if (n.heal) { n.acc += b.mhp * .004 * lit * dt; const h = Math.floor(n.acc); if (h >= 1) { n.acc -= h; b.hp = Math.min(b.mhp, b.hp + h); b.lastHp = b.hp; n.pend += h; n.tot += h } }
  n.lh = b.hp;
  if (n.pend > 0 && (n.ft -= dt) <= 0) { n.ft = 1; if (window.NET) NET.heal(b, n.pend); n.pend = 0 }
  if (n.tot > 0 && (n.pt -= dt) <= 0) { n.pt = 2.5; popText(b.x, b.y - b.h - 10, "+" + n.tot, "#bfe6ff", true); n.tot = 0 }
  if (n.rite) { if (b.act && b.act.k === "rite") n.rite.t += dt; else n.rite = null } // a poise break or stagger cancels the Last Rite
  if (b.phase > 2) {
    n.riteT -= dt; if (n.riteT <= 0 && b.mode === "idle" && !b.act && !b.follow && !(b.stagger > 0) && !b.nextK) { n.riteT = 16; b.nextK = "rite"; b.cd = Math.min(b.cd, .1) }
    if ((n.relT -= dt) <= 0) { n.relT = 22; const d = n.c.filter(c => !dkLit(c)); if (d.length) dkLight(b, pick(d)) } // he lights one again
  }
}
function dkHierGround(b) {
  const n = b.nb; if (!n) return; const rite = !!n.rite;
  for (const c of n.c) {
    const lit = dkLit(c);
    if (lit) { // the candle's safe glow (110 px): faint always, bright during the Last Rite
      cx.save(); cx.fillStyle = `rgba(255,226,122,${rite ? .3 : .08})`; cx.beginPath(); cx.ellipse(c.x, c.y, 110, 66, 0, 0, 6.283); cx.fill();
      cx.strokeStyle = `rgba(255,226,122,${rite ? .95 : .3})`; cx.lineWidth = rite ? 4 : 2; cx.setLineDash([12, 8]); cx.stroke(); cx.restore();
      if (n.heal) { cx.save(); cx.strokeStyle = "rgba(191,230,255,.55)"; cx.lineWidth = 2; cx.setLineDash([6, 8]); cx.lineDashOffset = -T * 40; cx.beginPath(); cx.moveTo(c.x, c.y - 30); cx.lineTo(b.x, b.y - 60); cx.stroke(); cx.restore() } // the vigil feeds him
    } else { dkR("#4a5262", c.x - 9, c.y - 6, 18, 6); dkR("#8a94a8", c.x - 6, c.y - 14, 12, 8); if (Math.random() < .03) part({ x: c.x, y: c.y - 16, vy: -30, life: .9, size: 5, col: "#9aa8b8", a: .4 }) } // snuffed stub
  }
}
// Last Rite: frost creeps over everything outside a lit candle's glow; the countdown hangs over him.
function dkHierOverlay(b, vx, vy, vw, vh) {
  const n = b.nb; if (!n || !n.rite) return; const k = clamp(n.rite.t / n.rite.D, 0, 1);
  cx.save(); cx.fillStyle = `rgba(200,230,255,${.1 + .38 * k})`; cx.beginPath(); cx.rect(vx, vy, vw, vh);
  for (const c of n.c) if (dkLit(c)) { cx.moveTo(c.x + 110, c.y); cx.ellipse(c.x, c.y, 110, 66, 0, 0, 6.283) }
  cx.fill("evenodd");
  cx.font = "bold 28px 'Pixelify Sans',monospace"; cx.textAlign = "center"; cx.fillStyle = "#ffffff"; cx.fillText(Math.max(0, n.rite.D - n.rite.t).toFixed(1), b.x, b.y - b.h - 20); cx.restore();
}
function dkHalo(b, n) { // blades orbit his head, then fly one by one; each re-aims until 0.3 s before it flies; one white blade can be parried
  const tgt = BT, q0 = rand(0, 6.283), w = Math.floor(n / 2), cy = () => b.y - b.h * .75;
  for (let i = 0; i < n; i++) {
    const a0 = q0 + i / n * 6.283, arm = .75 + i * .27, p = bshot(b, "fx-blade", b.x + Math.cos(a0) * 78, cy() + Math.sin(a0) * 26, 0, 380, { arm, noTg: 1, r: 11, life: 2.6, dmg: b.atk * .8, reflect: i === w });
    if (!p) continue;
    const L = telegraph(b, { shape: "line", x: p.x, y: p.y + 24, ang: 0, len: 440, w: 28, t: arm, snd: 0, glint: 0, col: i === w ? "255,255,255" : "190,90,255" });
    L.at = h => { if (p.arm > 0 && !p.mine) { h.x = p.x; h.y = p.y + 24; if (h.life - h.t > .3 && !tgt.dead) { const g = Math.atan2(tgt.y - 24 - p.y, tgt.x + (tgt.vx || 0) * .25 - p.x); h.ang = g; p.ang = g } } };
    BFX.push({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: arm + .05, owner: b, draw: () => { }, follow: e => { if (p.arm > 0 && !p.mine) { const g = a0 + e.t * 3; p.x = b.x + Math.cos(g) * 78; p.y = cy() + Math.sin(g) * 26 } } });
  }
}
function dkPull(b, a, dt) {
  const d = dist(P.x, P.y, b.x, b.y); if (!P.dead && d > 60) { const s = Math.min(d - 60, 170 * (1 + .25 * coop(b)) * dt); moveEnt(P, (b.x - P.x) / d * s, (b.y - P.y) / d * s) }
  if (Math.random() < .6) { const g = rand(0, 6.283), r = rand(150, 380); part({ x: b.x + Math.cos(g) * r, y: b.y - 30 + Math.sin(g) * r * .6, vx: -Math.cos(g) * 220, vy: -Math.sin(g) * 130, life: .5, size: 4, col: pick(["#ffffff", "#bfe6ff"]), add: 1 }) }
}
function dkIceLines(b, a) {
  const m = a.mk || b; if (a.mk && walkable(m.x, m.y)) { b.x = m.x; b.y = m.y }
  const n = b.enraged ? 8 : 6, q = rand(0, 6.283), x = m.x, y = m.y;
  for (let i = 0; i < n; i++) { const g = q + i / n * 6.283, x1 = x + Math.cos(g) * 400, y1 = y + Math.sin(g) * 400; telegraph(b, { shape: "line", x, y, ang: g, len: 400, w: 36, t: .62, snd: i ? 0 : 1, glint: 0 }); bq(b, .62, () => { linger(b, .3, () => segHit(b, x, y, x1, y1, 18, .8)); for (let j = 1; j < 6; j++) burst(lerp(x, x1, j / 5), lerp(y, y1, j / 5) - 8, 3, ["#ffffff", "#bfe6ff", "#7ac8ff"], 160, .35, 4) }) }
  snd("ice-shatter", { rate: .8, vol: .6 });
}
const dkHierFall = (x, y) => { cx.save(); cx.globalAlpha = .55; dkR("#dff4ff", x - 14, y - 600, 28, 600); cx.globalAlpha = 1; dkR("#dfe8f2", x - 12, y - 90, 24, 90); dkR("#7ac8ff", x - 4, y - 84, 8, 8); cx.restore() };
const dkDrawGhost = h => { if (h.px === undefined) return; const x = Math.round(h.px), y = Math.round(h.py); shadow(x, y, 18, .2); cx.save(); cx.globalAlpha = .8; dkR("#dfe8f2", x - 12, y - 56, 24, 56); dkR("#bcd0e4", x - 16, y - 12, 32, 12); dkR("#7ac8ff", x - 4, y - 46, 8, 8); dkR("#ffe27a", x + 14, y - 30 + Math.sin(T * 8 + x * .05) * 2, 5, 7); cx.restore() };
NB2.alias.hierophant = { "atk-staff": "atk-claw", "atk-halo": "atk-cage", "atk-bell": "cast", "atk-ascend": "atk-blink", "atk-pull": "atk-cage", "atk-procession": "atk-cage", "atk-rite": "atk-fury" };
NB2.cfg.hierophant = {
  scale: 2, r: 40, h: 170, wcol: "rgba(122,200,255,.9)", hw: 24, hh: 12, spd: 80, phases: [.66, .33], pace: 1, idle: [1.0, .8, .6], poise: .12,
  ms: { dormant: 700, idle: 220, move: 150 }, enrageSeq: "atk-rite", punish: ["staff"],
  phaseTxt: { 2: "THE PROCESSION", 3: "THE LAST RITE" },
  always: (b, dt) => dkHierTick(b, dt), ground: dkHierGround, overlay: dkHierOverlay,
  onPhase: (b, n) => { dkRelight(b, true); toastMsg(n === 3 ? "LAST RITE: stand in a candle's light!" : "The candles burn again.") },
  atk: {
    // Staff: two sweeps, then a delayed slam on a tracked spot.
    staff: {
      seq: "atk-staff", rng: [0, 250], cd: 2.5, w: 3,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .42, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, tell: 1, face: 1, ev: "hold" }, { f: 6, d: .1, live: 1, ev: "sweep" }, { f: 7, d: .3, tell: 1, face: 1, ev: "again" }, { f: 6, d: .1, live: 1, ev: "sweep" }, { f: [3, 4, 5], d: .6, tell: 1, face: 1, ev: "slamTell" }, { f: 8, d: .12, live: 1, ev: "slam" }, { f: [9, 10, 11], d: 1.2, rec: 1 }]),
      tell: (b, a) => { a.arc = 200; a.arcK = .75 }, again: (b, a) => { a.arc = 200; a.arcK = .75 },
      slamTell: (b, a) => { a.arc = 0; a.mk = dkTrack(b, t => dkSpot(b, t, 150), 96, a.stages[a.si].d / a.spd * a.tellK) },
      sweep: b => { snd("swing-heavy", { rate: 1 }); shake(.25); arcHit(b, 200, 1.18, .8); sparks(b.x + b.face * 120, b.y - 60, 8, ["#ffffff", "#bfe6ff"], 220) },
      slam: (b, a) => { const p = a.mk || dkSpot(b, BT, 150); snd("boss-slam", { rate: 1.2 }); bImpact(b, p.x, p.y, 1, ["#dfe8f2", "#bfe6ff", "#7ac8ff"]); areaHit(b, p.x, p.y, 96, 1.3) }
    },
    // Halo blades: 6 orbit, then fly one by one at you, re-aimed late. The white one can be parried, the purple ones rolled through.
    halo: { seq: "atk-halo", rng: [120, 750], cd: 5, w: 3, stages: (b, a) => stdA(b, a, .45, .4, .12, .3, 1.2), strike: b => { snd("boss-roar", { rate: 1.6, vol: .5 }); dkHalo(b, 6 + coop(b) + (b.enraged ? 1 : 0)) } },
    // Bell toll: two low rings 0.25 s apart; jump both.
    bell: {
      seq: "atk-bell", rng: [0, 700], cd: 5, w: 2.6, stages: (b, a) => stdA(b, a, .45, .4, .12, .9, 1.3),
      tg: b => ({ shape: "ring", x: b.x, y: b.y, r: 390, r0: 40, col: "255,226,122" }), tell: b => popText(b.x, b.y - b.h - 24, "JUMP!", "#ffe27a", true),
      strike: b => { for (const k of [0, .25]) bq(b, k, () => { snd("boss-slam", { rate: 1.5 }); shake(.45); bwave(b, b.x, b.y, "fx-ring", { sp: 340, low: 1, w: 26, life: 1.15 }); ring(b.x, b.y - 40, 16, 200, "#dfe8f2", .35, 6) }) }
    },
    // Phase 2: frozen procession. Ghost lanes cross the arena with one gap (enraged: a second wave across the first).
    procession: {
      seq: "atk-procession", ph: 2, rng: [0, 900], cd: 11, w: 2.4,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .5, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .45, tell: 1, face: 1, ev: "hold" }, { f: 6, d: .15, ev: "strike" }, { f: [7, 8], d: .4 }, { f: [9, 10, 11], d: 2.6, rec: 1 }]),
      strike: b => { snd("boss-roar", { rate: 1.2, vol: .6 }); const o = { n: 7 + (coop(b) > 0 ? 1 : 0), sep: 68, w: 60, warn: .95, sp: 330, mult: .9, seq: "fx-penitent", col: "190,200,255", cols: ["#dfe8f2", "#7ac8ff"], draw: dkDrawGhost }, v = dkLanes(b, o); if (b.enraged) bq(b, 2.4, () => dkLanes(b, Object.assign({}, o, { vert: !v }))) }
    },
    // Phase 2: ascension. He rises; a shadow tracks you until 0.25 s before he comes down; radial ice lines follow.
    ascend: {
      seq: "atk-ascend", ph: 2, rng: [0, 900], cd: 9, w: 2.2,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .45, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .35, ev: "up" }, { hide: 1, d: 1.05, ev: "shadow" }, { f: [6, 7], d: .25, ev: "lines" }, { f: [8, 9, 10, 11], d: 1.2, rec: 1 }]),
      up: b => { snd("jump", { rate: .5 }); burst(b.x, b.y - 60, 14, ["#ffffff", "#bfe6ff"], 240, .5, 4) },
      shadow: (b, a) => dkSky(b, a, 66, 1.2, dkHierFall), lines: (b, a) => dkIceLines(b, a)
    },
    // Phase 2: communion pull. Pulled in over 1.2 s, then a halo burst (circle) and a low ring to jump.
    pull: {
      seq: "atk-pull", ph: 2, rng: [0, 800], cd: 10, w: 2,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: .42, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: .3, tell: 1, face: 1, ev: "hold" }, { f: [6, 7], d: 1.2 * a.spd, ev: "pulling", tick: dkPull }, { f: 8, d: .12, ev: "burst" }, { f: [9, 10, 11], d: 1.3, rec: 1 }]),
      tg: b => [{ shape: "circle", x: b.x, y: b.y, r: 105 }, { shape: "ring", x: b.x, y: b.y, r: 380, r0: 105, col: "255,226,122" }],
      pulling: b => snd("boss-roar", { rate: .8, vol: .5 }),
      burst: b => { snd("boss-slam", { rate: .8 }); shake(.6); areaHit(b, b.x, b.y, 105, 1.3); bwave(b, b.x, b.y, "fx-ring", { sp: 380, low: 1, w: 30, life: 1.0, dmg: b.atk }); ring(b.x, b.y - 40, 16, 260, "#ffffff", .4, 7) }
    },
    // Phase 3, every ~16 s (from always): 2.5 s countdown, then everything outside a lit candle's glow takes a huge hit. Poise break cancels it.
    rite: {
      seq: "atk-rite", ph: 3, rng: [0, 2000], w: 0, cd: 0, held: 0, can: () => false,
      stages: (b, a) => dkSt(b, a, [{ f: [0, 1, 2], d: 1.2 * a.spd, tell: 1, face: 1, ev: "tell" }, { f: [3, 4, 5], d: 1.3 * a.spd, tell: 1, ev: "hold" }, { f: 6, d: .15, ev: "strike" }, { f: [7, 8], d: .6 }, { f: [9, 10, 11], d: 1.8, rec: 1 }]),
      tell: b => { const n = dkH(b); if (!n.c.some(dkLit)) { const c = n.c.slice().sort((p, q) => dist(p.x, p.y, BT.x, BT.y) - dist(q.x, q.y, BT.x, BT.y))[0]; if (c) dkLight(b, c) } n.rite = { t: 0, D: 2.5 }; snd("boss-roar", { rate: .5, vol: .9 }); popText(b.x, b.y - b.h - 44, "LAST RITE: STAND IN THE LIGHT!", "#ffe27a", true) },
      strike: b => { const n = dkH(b); n.rite = null; shake(.9); snd("ice-shatter", { rate: .6, vol: 1 }); if (!lowFx()) flash(.25, "#dff4ff"); ring(b.x, b.y - 40, 20, 600, "#ffffff", .5, 9);
        if (!P.dead) { if (n.c.some(c => dkLit(c) && edist(c.x, c.y, P.x, P.y) < 110)) popText(P.x, P.y - 80, "SAFE", "#ffe27a", true); else hurtPlayer(b.atk * 2.2, { x: b.x, y: b.y, noJump: 1 }, "unparryable") } }
    }
  }
};
