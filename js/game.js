/* Eternal Realms gameplay: classes, player, combat (slash-parry, dash, jump, fireball, skills, ultimates), projectiles, hazards, loot.
   Uses js/engine.js. Enemies and bosses live in js/foes.js; screens, HUD, shops and saving in js/ui.js. */
const snd = (n, o) => { try { if (window.AUDIO) AUDIO.sfx(n, o) } catch (e) { } };
const CLS = [
  { n: "Swordsman", w: "sword", ac: "#6fb4ff", s: [120, 50, 14, 10, 10], wn: "Iron Longsword", k: "Crescent Slash", u: "Blade Storm", d: "Balanced blade. Fast combo, a flying crescent and orbiting swords.", p: "Riposte", pd: "A perfect parry launches an instant counter-slash at the attacker for triple damage." },
  { n: "Mage", w: "staff", ac: "#c58bff", s: [85, 120, 17, 5, 9.5], wn: "Oak Staff", k: "Frost Nova", u: "Meteor Fall", d: "Homing bolts aimed with the mouse. Freezes crowds, rains meteors.", p: "Blink", pd: "Dash becomes a teleport that leaves a frost burst, freezing foes where you stood." },
  { n: "Assassin", w: "dagger", ac: "#a0a0c0", s: [90, 70, 15, 6, 11.5], wn: "Night Dagger", k: "Shadow Step", u: "Thousand Cuts", d: "Lightning stabs, high crits. Blinks behind foes.", p: "Backstab", pd: "Hits from behind always crit and deal 50% more." },
  { n: "Archer", w: "bow", ac: "#6fd88a", s: [95, 80, 15, 7, 10.5], wn: "Hunter Bow", k: "Arrow Fan", u: "Rain of Arrows", d: "Mouse-aimed arrows with aim assist. Hold to charge a piercing shot.", p: "Evasive Shot", pd: "Every dash looses three arrows toward your aim." },
  { n: "Berserker", w: "axe", ac: "#ff7a5c", s: [140, 40, 18, 6, 9.5], wn: "Rusted Greataxe", k: "Whirlwind", u: "Blood Fury", d: "Huge cleaves and a spinning whirlwind. Fury heals as it hits.", p: "Bloodlust", pd: "Deal up to 60% more damage as your HP drops. Every kill heals 6%." },
  { n: "Paladin", w: "mace", ac: "#ffd45c", s: [135, 70, 12, 14, 9], wn: "Blessed Mace", k: "Holy Light", u: "Divine Judgment", d: "Tough and steady. Heals with light, smites everything nearby.", p: "Holy Guard", pd: "Hold Parry to raise a shield that blocks 70% of frontal damage. Perfect parries heal 8%." },
  { n: "Dragon Knight", w: "spear", ac: "#ff9a4a", s: [125, 60, 15, 11, 10], wn: "Drake Lance", k: "Dragon Breath", u: "Wyrm Descent", d: "Long lance reach, fire breath and a leaping meteor strike.", p: "Dragon Leap", pd: "Jumps go higher and every landing bursts into a ring of fire." }
];
// Weapons: rng reach, arc width, combo multipliers m, rate between ranged shots.
// Melee (no spam): wind is the wind-up before the hit lands, rec the recovery after each combo hit (no new swing),
// win the combo window at the end of recovery. A press in the window chains the next hit; an earlier press is
// dropped, adds a short lockout and breaks the combo, so mashing deals less than timed presses.
const WPN = {
  sword: { rng: 64, arc: 2.3, m: [1.25, 1.4, 2.4], wind: .08, rec: [.35, .35, .6], win: .15 },
  dagger: { rng: 50, arc: 1.9, m: [.95, 1, 1.9], wind: .05, rec: [.22, .22, .42], win: .13, crit: .3 },
  axe: { rng: 70, arc: 2.7, m: [1.75, 1.75, 3.1], wind: .14, rec: [.5, .5, .8], win: .17 },
  mace: { rng: 60, arc: 2.3, m: [1.5, 1.5, 2.6], wind: .11, rec: [.42, .42, .7], win: .16 },
  spear: { rng: 88, arc: 1.2, m: [1.25, 1.4, 2.5], wind: .09, rec: [.38, .38, .62], win: .15 },
  bow: { ranged: "arrow", rate: .24, m: [1] }, staff: { ranged: "bolt", rate: .28, m: [1.1] }
};
// Melee timing shared by all melee weapons: lock is the lockout added by a too-early press, grace the time after
// recovery in which a press still chains the combo.
const MEL = { lock: .15, grace: .1 };
// Hold to charge (melee): charging shows after start s of holding; half and full are the hold times for each level.
// mult is the damage of the charged slash against a tapped first hit; counter/heal are the charged parry's damage
// and the Paladin's heal (share of max HP) for each level.
const CHG = { start: .2, half: .6, full: 1.2, mult: [1, 1.8, 3], wind: .07, rng: 1.15, arc: 1.4, kb: [0, 170, 240], stop: [0, .1, .15], counter: [0, 2.2, 3.5], heal: [0, .06, .12] };
// Effects from js/fx.js (weapon-fx) when it is loaded; drawCharge keeps its own glow when it is not.
const fxOn = () => typeof (window.FX || FX).play === "function";
const fxPlay = (n, x, y, o) => { if (fxOn()) (window.FX || FX).play(n, x, y, o) };
const xpNeed = l => Math.round(40 * l ** 1.55);
const me = { name: "Hero", ci: 0, lvl: 1, xp: 0, gold: 0, hp: 100, mp: 50, ult: 0, items: { hp: 2, mp: 1, elixir: 0 }, up: { wpn: 0, arm: 0, boots: 0, ring: 0, heart: 0 }, bosses: {}, chests: [], kills: 0, playT: 0, title: "Wanderer", sp: 0, stat: { mel: 0, def: 0, mag: 0, agi: 0 }, quest: null, statV: 1 };
// Levelling works like Blox Fruits: each level gives a small base boost plus 3 stat points to spend.
const STATS = [
  { k: "mel", n: "Melee", d: "+2.5% weapon damage per point" },
  { k: "def", n: "Defense", d: "+3% max HP and +0.4 defence per point" },
  { k: "mag", n: "Magic", d: "+3% skill, fireball and ultimate damage, +2% max MP per point" },
  { k: "agi", n: "Agility", d: "+0.6% move speed and faster dash recharge per point (up to +30%)" }
];
function stats() {
  const c = CLS[me.ci].s, L = me.lvl - 1, u = me.up, s = me.stat, agi = Math.min(.3, s.agi * .006);
  return {
    mhp: Math.round(c[0] * (1 + .06 * L) * (1 + .03 * s.def) + u.heart * 20), mmp: Math.round(c[1] * (1 + .03 * L) * (1 + .02 * s.mag)),
    atk: c[2] * (1 + .05 * L) * (1 + .12 * u.wpn) * (P.fury > 0 ? 1.6 : 1), def: c[3] * (1 + .04 * L) + u.arm * 3 + s.def * .4,
    mel: 1 + .025 * s.mel, mag: 1 + .03 * s.mag, dashT: .55 * (1 - agi),
    spd: c[4] / 10 * (1 + (u.boots ? .12 : 0)) * (P.fury > 0 ? 1.3 : 1) * (1 + agi), crit: (WPN[CLS[me.ci].w].crit || .1) + (u.ring ? .1 : 0)
  };
}
const P = { x: SPAWN.x, y: SPAWN.y, z: 0, vz: 0, hw: 10, hh: 8, vx: 0, vy: 0, aim: Math.PI / 2, dir: 0, mv: false, walkT: 0, iframes: 0, dash: 0, dashV: [0, 1], charges: 2, chargeT: 0, atkCd: 0, atkT: 0, combo: 0, comboT: 0, hitSet: null, parryT: 0, parryCd: 0, skillCd: 0, fireCd: 0, fireCh: -1, bowCh: -1, windT: 0, queued: 0, mash: 0, held: 0, chg: 0, chgT: 0, chgOn: false, rel: 0, swingLv: 0, chgLv: 0, buf: {}, sq: 0, hop: false, plunge: false, fury: 0, storm: 0, spin: 0, breath: 0, cuts: null, counter: 0, regen: 0, dead: false, lastHit: 0, zone: "" };
const PROJ = [], HAZ = [], LOOT = [], GHOST = [];

/* ---------- Damage ---------- */
function hurtPlayer(raw, src, kind) {
  if (P.dead || P.iframes > 0 || P.cuts) return false;
  if (kind !== "area" && P.z > 14 && kind !== "air" && !(src && src.noJump)) return false; // boss shots and hazards set noJump: only rolling dodges them
  const sx = src ? src.x : P.x, sy = src ? src.y : P.y;
  // Parry: dedicated window from any side, or a slash whose arc faces the attack.
  if (kind !== "area" && kind !== "unparryable") {
    const ang = Math.atan2(sy - P.y, sx - P.x);
    if (P.parryT > 0) { doParry(src, P.parryT > .1); return "parry" }
    if (P.atkT > 0 && Math.abs(angDiff(ang, P.aim)) < WPN[CLS[me.ci].w].arc / 2 + .3 && !WPN[CLS[me.ci].w].ranged) { doParry(src, false); return "parry" }
  }
  let guard = 1; // Paladin Holy Guard: a held shield soaks frontal hits
  if (me.ci === 5 && (act("parry") || MOUSE.r) && Math.abs(angDiff(Math.atan2(sy - P.y, sx - P.x), P.aim)) < 1.3) { guard = .3; sparks(P.x + Math.cos(P.aim) * 20, P.y - 30 + Math.sin(P.aim) * 20, 8, ["#fff7c0", "#ffd45c"], 260); snd("parry", { rate: .7, vol: .6 }) }
  const st = stats(), d = Math.max(1, Math.round(raw * guard * 50 / (50 + st.def)));
  me.hp -= d; P.iframes = .7; P.lastHit = T; heroPose("hurt", .25); shake(.35); hitstop(.06); flash(.25, "#ff4d6a");
  const a = Math.atan2(P.y - sy, P.x - sx); if (src) moveEnt(P, Math.cos(a) * 26, Math.sin(a) * 26);
  popText(P.x, P.y - 70, "-" + d, "#ff7a8a"); burst(P.x, P.y - 30, 10, ["#ff6a7a", "#ffffff"], 160, .4, 4); snd("hurt");
  if (me.hp <= 0) playerDie();
  return true;
}
function doParry(src, perfect) {
  P.parryT = 0; P.parryCd = .05; P.charges = 2; P.iframes = Math.max(P.iframes, .35); P.counter = 1.2;
  me.ult = Math.min(100, me.ult + (perfect ? 18 : 12));
  const x = src ? (src.x + P.x) / 2 : P.x, y = src ? (src.y + P.y) / 2 - 28 : P.y - 30;
  hitstop(perfect ? .16 : .1); slowmo(perfect ? .45 : .25, .3); flash(perfect ? .45 : .25, "#fff6d8"); shake(.4); FX.zoom = perfect ? .08 : .05;
  ring(x, y, 6, perfect ? 110 : 70, "#ffffff", .35, 6); ring(x, y, 4, perfect ? 70 : 46, "#ffd86b", .45, 4);
  sparks(x, y, perfect ? 26 : 16, ["#ffffff", "#ffe9a8", "#ffd86b"], 520); glow(x, y, perfect ? 120 : 80, "rgba(255,240,190,.9)", .3);
  for (let i = 0; i < 4; i++) part({ x, y, life: .25, size: 3, col: "#ffffff", kind: "spark", vx: Math.cos(i * 1.57 + .78) * 900, vy: Math.sin(i * 1.57 + .78) * 900, drag: 12, add: 1 });
  popText(x, y - 30, perfect ? "PERFECT PARRY!" : "PARRY!", "#ffe27a", true); snd("parry", { vol: 1.2 });
  const lv = P.chg; if (lv) { P.chg = 0; P.rel = 0; P.chgT = 0 } // a stored charge is spent on the counter
  if (src && src.onParry) src.onParry(perfect);
  if (lv && src && src.hp > 0 && !src.dead) chargedCounter(src, lv, perfect);
  else if (perfect && me.ci === 0 && src && src.hp > 0 && !src.dead) riposte(src); // Swordsman: Riposte
  const heal = (perfect && me.ci === 5 ? .08 : 0) + (me.ci === 5 ? CHG.heal[lv] : 0); // Paladin: parries heal, charged ones more
  if (heal) { const h = Math.round(stats().mhp * heal); me.hp = Math.min(stats().mhp, me.hp + h); popText(P.x, P.y - 80, "+" + h, "#7dffb0", true) }
  return lv;
}
// Charged parry: dash to the attacker and cut with the stored charge; the attacker staggers longer. A Swordsman's perfect one is a charged Riposte and cuts deeper.
function chargedCounter(e, lv, perfect) {
  const a = Math.atan2(e.y - P.y, e.x - P.x), d = Math.max(0, dist(P.x, P.y, e.x, e.y) - (e.r || 16) - 24), col = CLS[me.ci].ac;
  for (let i = 0; i < 5; i++) GHOST.push({ x: P.x + Math.cos(a) * d * i / 5, y: P.y + Math.sin(a) * d * i / 5, z: P.z, dir: P.dir, f: P.lastF, t: .25 });
  moveEnt(P, Math.cos(a) * d, Math.sin(a) * d); P.aim = a; P.swingAt = T;
  e.stagger = Math.max(e.stagger || 0, 1.6 + .6 * lv); if (!e.boss) { e.st = "rec"; e.t = e.stagger }
  snd("charged-slash"); snd("swing-heavy", { rate: .8 });
  setTimeout(() => { if (e.dead) return; const y = e.y - (e.h || 40) / 2; slashFx(e.x, y, a, 100, 3.8, "#ffffff", .35, 20); slashFx(e.x, y, a + 1.2, 90, 3, col, .35, 14); ring(e.x, y, 6, 90 + 30 * lv, "#ffe27a", .35, 5); fxPlay("charge-full", e.x, y, { ang: a, flip: Math.cos(a) < 0, scale: 1 });
    dealDmg(e, CHG.counter[lv] * (perfect ? me.ci === 0 ? 1.8 : 1.3 : 1), { kb: 200, ang: a, stop: .14, noCounter: 1 }); popText(e.x, e.y - (e.h || 40) - 30, lv > 1 ? "CHARGED COUNTER!" : "COUNTER!", "#ffe27a", true) }, 60);
}
function riposte(e) {
  const a = Math.atan2(e.y - P.y, e.x - P.x), d = Math.max(0, dist(P.x, P.y, e.x, e.y) - (e.r || 16) - 24);
  for (let i = 0; i < 5; i++) GHOST.push({ x: P.x + Math.cos(a) * d * i / 5, y: P.y + Math.sin(a) * d * i / 5, z: P.z, dir: P.dir, f: P.lastF, t: .25 });
  moveEnt(P, Math.cos(a) * d, Math.sin(a) * d); P.aim = a;
  setTimeout(() => { if (e.dead) return; slashFx(e.x, e.y - (e.h || 40) / 2, a, 90, 3.4, "#ffffff", .3, 18); slashFx(e.x, e.y - (e.h || 40) / 2, a + 1.2, 80, 2.6, CLS[0].ac, .3, 12); dealDmg(e, 3, { kb: 120, ang: a, stop: .1, noCounter: 1 }); popText(e.x, e.y - (e.h || 40) - 30, "RIPOSTE!", "#cfe6ff", true) }, 60);
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return d };
function playerDie() {
  P.dead = true; P.deadAt = T; me.hp = 0; P.held = P.chg = P.chgT = P.rel = 0; P.chgOn = false; snd("player-death"); slowmo(1, .25); flash(.6, "#000"); burst(P.x, P.y - 30, 40, ["#ffffff", "#4a7fd0", "#c58bff"], 260, 1.2, 6);
  setTimeout(() => { if (window.UI) UI.death() }, 1300);
}
function respawn() {
  P.dead = false; P.pose = null; const st = stats(); me.hp = st.mhp; me.mp = st.mmp; P.x = SPAWN.x; P.y = SPAWN.y; P.iframes = 2; P.z = 0;
  me.gold = Math.floor(me.gold * .85); if (window.resetFoes) resetFoes(); CAM.x = P.x; CAM.y = P.y;
}
// Damage an enemy or boss from the player. Returns damage dealt.
function dealDmg(e, mult, o = {}) {
  if (!e || e.dead || e.inv) return 0;
  if (e.immune && e.immune(o)) return 0; // boss hooks in js/bosses.js: shields, the Scarab King while his Queen lives
  const st = stats(), back = me.ci === 2 && !e.boss && Math.sign(P.x - e.x) === -Math.sign(e.face || 1); // Assassin: Backstab
  let crit = back || Math.random() < st.crit + (o.critBonus || 0) || P.counter > 0 && !o.noCounter;
  if (back) mult *= 1.5;
  if (me.ci === 4) mult *= 1 + .6 * (1 - Math.max(0, me.hp) / st.mhp); // Berserker: Bloodlust
  if (P.counter > 0 && !o.noCounter) { P.counter = 0; mult *= 1.5 }
  if (e.stagger > 0) mult *= 1.5;
  const d = Math.max(1, Math.round(st.atk * mult * ((o.mag ?? P.casting) ? st.mag : st.mel) * rand(.9, 1.1) * (crit ? 1.8 : 1) * (e.dmgMul ? e.dmgMul(o) : 1))); // dmgMul: boss armour (Golem), stuck or cracked bosses take more
  e.hp -= d; e.flash = .12; me.ult = Math.min(100, me.ult + (o.ultGain ?? 2.5));
  if (P.fury > 0) me.hp = Math.min(stats().mhp, me.hp + d * .1);
  const kb = o.kb ?? 60, a = o.ang ?? Math.atan2(e.y - P.y, e.x - P.x);
  if (!e.boss) { e.kx = Math.cos(a) * kb * 6; e.ky = Math.sin(a) * kb * 6 }
  popText(e.x + rand(-10, 10), e.y - (e.h || 50) - 10, (crit ? "✦" : "") + d, crit ? "#ffd86b" : "#ffffff", crit);
  sparks(e.x, e.y - (e.h || 40) / 2, crit ? 12 : 7, o.cols || ["#ffffff", "#ffe9a8", CLS[me.ci].ac], 380, a, .9);
  if (!FX.hit(e, a, crit, o)) ring(e.x, e.y - (e.h || 40) / 2, 4, crit ? 46 : 28, "#ffffff", .14, crit ? 4 : 3); // impact pop (js/fx.js sheet)
  if (o.stop !== 0) hitstop(FX.freeze(o.stop ?? (crit ? .07 : .045))); shake(crit ? .2 : .1);
  snd(crit ? "hit-crit" : "enemy-hit", { vol: .9 });
  if (e.hp <= 0) killFoe(e);
  return d;
}

/* ---------- Player update ---------- */
function aimInput() {
  // Mouse aims when used; otherwise the last move direction. Aim assist bends toward the nearest foe in a cone.
  let a = P.aim;
  if (MOUSE.used && !TOUCH.on) { const [vx, vy] = camView(); const wx = vx + MOUSE.x / Z, wy = vy + MOUSE.y / Z; a = Math.atan2(wy - (P.y - 28), wx - P.x); P.mx = wx; P.my = wy }
  else { P.mx = P.x + Math.cos(a) * 160; P.my = P.y + Math.sin(a) * 160 }
  return a;
}
function assist(a, range, cone) {
  let best = null, bd = cone;
  for (const e of allFoes()) { if (e.dead || e.inv) continue; const d = dist(P.x, P.y, e.x, e.y); if (d > range) continue; const da = Math.abs(angDiff(Math.atan2(e.y - (e.h || 40) / 2 - (P.y - 28), e.x - P.x), a)); if (da < bd) { bd = da; best = e } }
  return best ? Math.atan2(best.y - (best.h || 40) / 2 - (P.y - 28), best.x - P.x) : a;
}
function updPlayer(dt) {
  if (P.dead) return;
  const st = stats(), c = CLS[me.ci], wp = WPN[c.w];
  for (const k of ["iframes", "dash", "atkCd", "atkT", "comboT", "parryT", "parryCd", "skillCd", "fireCd", "fury", "storm", "spin", "breath", "counter"]) P[k] -= dt;
  for (const k in P.buf) if ((P.buf[k] -= dt) <= 0) delete P.buf[k];
  if (P.pin && P.pin(dt)) return; // held by a boss (grab, swallow, frozen): js/bosses.js runs it
  if (P.charges < 2) { P.chargeT += dt; if (P.chargeT > st.dashT) { P.charges++; P.chargeT = 0 } }
  me.mp = Math.min(st.mmp, me.mp + (4 + st.mmp * .02) * dt);
  if (T - P.lastHit > 5) me.hp = Math.min(st.mhp, me.hp + st.mhp * .012 * dt);
  P.aim = aimInput();
  if (actTap("attack") || MOUSE.lp) P.buf.atk = .18;
  if (actTap("parry") || MOUSE.rp) P.buf.parry = .12;
  if (actTap("dash")) P.buf.dash = .14;
  if (actTap("jump")) P.buf.jump = .12;
  if (actTap("skill")) P.buf.skill = .15;
  if (actTap("ult")) P.buf.ult = .2;
  // Movement: snappy acceleration toward the input direction.
  let ix = (act("right") ? 1 : 0) - (act("left") ? 1 : 0), iy = (act("down") ? 1 : 0) - (act("up") ? 1 : 0);
  if (TOUCH.on && (TOUCH.mx || TOUCH.my)) { ix = TOUCH.mx; iy = TOUCH.my }
  const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il }
  const was = P.mv; P.mv = il > .1; if (was && !P.mv && P.z === 0) P.stopAt = T;
  if (P.mv && !MOUSE.used) P.aim = Math.atan2(iy, ix);
  const slow = (P.fireCh >= 0 || P.bowCh >= 0 ? .55 : 1) * (P.atkT > 0 ? .45 : 1) * (P.breath > 0 ? .5 : 1) * (P.chgOn ? .5 : 1);
  const sp = 175 * st.spd * slow * (P.mud || 1), k = 1 - Math.exp(-(P.z > 0 ? 9 : 18) * (P.ice ? .12 : 1) * dt); // mud: icy water slows, ice: slippery floor (set by bosses each frame)
  if (P.dash > 0) { const u = 1 - P.dash / .15; const s = 900 * (1 - u * u * .7); P.vx = P.dashV[0] * s; P.vy = P.dashV[1] * s; if (Math.random() < .9) GHOST.push({ x: P.x, y: P.y, z: P.z, dir: P.dir, f: P.lastF, t: .22 }) }
  else if (P.hop) { P.vx *= .98; P.vy = Math.max(P.vy, 160) }
  else { P.vx = lerp(P.vx, ix * sp, k); P.vy = lerp(P.vy, iy * sp, k) }
  if (P.cuts) P.vx = P.vy = 0;
  const air = P.z > 0 || P.hop;
  moveEnt(P, P.vx * dt, P.vy * dt, air, P.vy);
  // Facing: from aim when the mouse is in use, from movement otherwise.
  const fa = MOUSE.used || P.atkT > 0 ? P.aim : P.mv ? Math.atan2(iy, ix) : null;
  if (fa !== null) { const cs = Math.cos(fa), sn = Math.sin(fa); P.dir = Math.abs(cs) > Math.abs(sn) * .9 ? (cs < 0 ? 2 : 3) : (sn < 0 ? 1 : 0) }
  if (P.mv && P.z === 0) { P.walkT += dt; if (P.walkT > .28) { P.walkT = 0; footDust() } }
  // Jump: fake height with gravity. Jumps never cross cliffs, water or lava.
  if (P.buf.jump && P.z === 0 && !P.hop) { delete P.buf.jump; P.vz = me.ci === 6 ? 470 : 340; P.z = .1; P.jumpAt = T; P.sq = -.18; snd("jump"); burst(P.x, P.y, 6, dustCols(), 80, .3, 4) }
  if (P.z > 0) {
    P.vz -= 1150 * dt; P.z += P.vz * dt;
    if (P.z <= 0) {
      P.z = 0; P.vz = 0;
      if (boxHits(P.x, P.y, P.hw, P.hh, false, 0)) { P.hop = true; P.z = 0 }
      else land();
    }
  } else if (P.hop) {
    P.z = 0; if (!boxHits(P.x, P.y, P.hw, P.hh, false, 0)) { P.hop = false; land() }
  }
  // Dash: two charges, short i-frames, cancels attack recovery.
  if (P.buf.dash && P.charges > 0 && P.dash <= 0 && !P.cuts) {
    delete P.buf.dash; P.charges--; P.chargeT = 0; P.dash = .15; P.iframes = Math.max(P.iframes, .18); P.atkCd = Math.min(P.atkCd, .05); P.atkT = 0; P.windT = 0; P.queued = 0; P.mash = 0; P.comboT = 0;
    let dx = ix, dy = iy; if (!dx && !dy) { dx = Math.cos(P.aim); dy = Math.sin(P.aim) } const l = Math.hypot(dx, dy); P.dashV = [dx / l, dy / l];
    P.dashEnd = .2; if (me.ci === 1) P.castAt = T; else P.rollAt = T; snd("dash"); burst(P.x, P.y - 4, 10, dustCols(), 140, .35, 4); ring(P.x, P.y, 4, 30, "rgba(255,255,255,.7)", .25, 3); P.sq = .15;
    if (me.ci === 1) { // Mage: Blink
      const ox = P.x, oy = P.y; ring(ox, oy - 20, 8, 90, "#cfeeff", .4, 6); burst(ox, oy - 20, 20, ["#ffffff", "#bfe6ff", "#c58bff"], 260, .5, 5); snd("ice-shatter", { vol: .6 });
      for (const e of allFoes()) if (!e.dead && dist(ox, oy, e.x, e.y) < 90 + (e.r || 16)) { e.frozen = Math.max(e.frozen || 0, 1.4); dealDmg(e, .6, { kb: 0, stop: 0, mag: 1 }) }
      moveEnt(P, P.dashV[0] * 150, P.dashV[1] * 150, P.z > 0, 0); P.dash = .02; glow(P.x, P.y - 20, 60, "rgba(200,160,255,.7)", .25); burst(P.x, P.y - 20, 14, ["#ffffff", "#c58bff"], 200, .4, 4);
    }
    if (me.ci === 3) for (let i = -1; i <= 1; i++) { const b = P.aim + i * .14; shoot({ x: P.x, y: P.y - 28, vx: Math.cos(b) * 720, vy: Math.sin(b) * 720, kind: "arrow", mine: true, mult: .6, pierce: 0, life: .7, trail: "#e9ffcf" }) } // Archer: Evasive Shot
  }
  if (P.dashEnd !== undefined) P.dashEnd -= dt;
  if (P.buf.parry && P.parryCd <= 0 && !P.cuts) { delete P.buf.parry; P.parryT = .2; P.parryCd = .42; snd("swing", { rate: 1.5, vol: .5 }); ring(P.x, P.y - 28, 30, 18, "rgba(255,246,216,.9)", .18, 3) }
  // Attacks
  if (!wp.ranged) meleeInput(dt, st, wp);
  else if (P.buf.atk && P.atkCd <= 0 && P.dash <= 0 && !P.cuts && c.w === "staff") { delete P.buf.atk; P.atkCd = wp.rate; magicBolt(1) }
  if (c.w === "bow") {
    if ((act("attack") || MOUSE.l) && P.atkCd <= 0 && P.bowCh < 0 && !P.cuts) P.bowCh = 0;
    if (P.bowCh >= 0) { P.bowCh += dt; if (P.bowCh > .9 && Math.random() < .4) part({ x: P.x + Math.cos(P.aim) * 26, y: P.y - 28 + Math.sin(P.aim) * 26, vx: rand(-30, 30), vy: rand(-30, 30), life: .3, size: 3, col: "#e9ffcf", add: 1 });
      if (!act("attack") && !MOUSE.l) { shootArrow(P.bowCh); P.bowCh = -1; P.atkCd = wp.rate } }
  }
  if (P.atkT > 0) meleeHits(st, wp);
  // Fireball: hold R to grow it, release to throw.
  if (act("fire") && P.fireCd <= 0 && P.fireCh < 0 && me.mp >= 12) { P.fireCh = 0; snd("magic-cast", { vol: .6 }) }
  if (P.fireCh >= 0) {
    P.fireCh = Math.min(1, P.fireCh + dt);
    const hx = P.x + Math.cos(P.aim) * 24, hy = P.y - 30 + Math.sin(P.aim) * 24, a = Math.random() * 6.283, r = 40 * (1 - P.fireCh) + 10;
    part({ x: hx + Math.cos(a) * r, y: hy + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, life: .25, size: 4, col: pick(["#ffd27a", "#ff8a3a", "#fff2c0"]), add: 1 });
    if (!act("fire")) { castFireball(P.fireCh); P.fireCh = -1; P.fireCd = .45 }
  }
  if (P.buf.skill && P.skillCd <= 0 && !P.cuts) { delete P.buf.skill; if (me.mp >= 18) { me.mp -= 18; useSkill(st) } else { popText(P.x, P.y - 70, "Not enough MP", "#9fc3ff"); snd("error") } }
  if (P.buf.ult) { delete P.buf.ult; if (me.ult >= 100 && !P.cuts) useUlt(st); else if (me.ult < 100) { popText(P.x, P.y - 70, "Ultimate " + Math.floor(me.ult) + "%", "#ffd86b"); snd("error") } }
  updSkills(dt, st);
  if (actTap("hp")) useItem("hp"); if (actTap("mp")) useItem("mp"); if (actTap("elixir")) useItem("elixir");
  P.sq *= Math.exp(-10 * dt);
  for (const g of GHOST) g.t -= dt; while (GHOST.length && GHOST[0].t <= 0) GHOST.shift();
}
function land() {
  P.sq = .22; P.landAt = T; snd("land", { vol: .7 }); burst(P.x, P.y, 8, dustCols(), 110, .35, 4);
  if (me.ci === 6) { // Dragon Knight: Dragon Leap
    ring(P.x, P.y, 8, 90, "#ff9a4a", .35, 6); burst(P.x, P.y - 6, 22, ["#ffd27a", "#ff8a3a", "#ff5a3a"], 260, .45, 6, -60); snd("fireball-explode", { vol: .5, rate: 1.3 }); shake(.15);
    for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < 90 + (e.r || 16)) { dealDmg(e, 1.2, { kb: 90, stop: 0, cols: ["#ffd27a", "#ff8a3a"] }); e.burn = 2 }
  }
  if (P.plunge) {
    P.plunge = false; const st = stats(); shake(.45); hitstop(.06); ring(P.x, P.y, 8, 110, "#ffffff", .4, 6); ring(P.x, P.y, 8, 80, CLS[me.ci].ac, .5, 4); sparks(P.x, P.y, 18, ["#ffffff", CLS[me.ci].ac], 420);
    snd("boss-slam", { vol: .6, rate: 1.4 });
    for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < 100 + (e.r || 16)) dealDmg(e, 2, { kb: 120, stop: 0 });
    P.atkCd = .3;
  }
}
const dustCols = () => ({ s: ["#ffffff", "#dfefff"], d: ["#f1d3a0", "#d9b07a"], v: ["#9c7a8c", "#6d5466"], g: ["#b8d79a", "#8fb97a"], h: ["#e8cfc6", "#cbb0aa"] })[regAt(P.x, P.y)] || ["#ddd"];
function footDust() { part({ x: P.x + rand(-6, 6), y: P.y, vx: rand(-15, 15), vy: rand(-25, -5), life: .35, size: 4, col: pick(dustCols()) }); snd("footstep", { vol: .25 }) }

// Melee input: a press swings, chains in the combo window, or is dropped with a lockout when too early.
// Holding the button charges; the level reached stays stored through rolls and hits until it is released or spent.
function meleeInput(dt, st, wp) {
  const press = P.buf.atk, down = act("attack") || MOUSE.l; delete P.buf.atk; // melee never buffers: a press counts only at the moment it lands
  if (press && !P.cuts) {
    if (P.z > 0) { if (P.atkCd <= 0 && P.dash <= 0) { P.plunge = true; P.vz = Math.min(P.vz, -500) } }
    else {
      P.held = 1; P.chgT = 0;
      if (P.atkCd <= 0 && P.windT <= 0 && P.dash <= 0) startSwing(wp, P.comboT > 0 && !P.mash);
      else if (P.atkCd <= wp.win && !P.mash) P.queued = 1; // timed press: the next combo hit starts as recovery ends
      else if (!P.queued && !P.mash) { P.mash = 1; P.atkCd += MEL.lock } // too early: dropped, short lockout, combo broken
    }
  }
  if (P.held) {
    if (!down) { P.held = 0; P.chgOn = false; P.chgT = 0; if (P.chg) P.rel = 1 } // released mid-roll: fires when the roll ends
    else {
      if (P.dash <= 0) P.chgT += dt; // charging pauses during a roll; the stored level stays
      if (!P.chgOn && P.chgT >= CHG.start) { P.chgOn = true; P.fxT = 0; snd("sword-charge", { vol: .7 }) }
      const lv = P.chgT >= CHG.full ? 2 : P.chgT >= CHG.half ? 1 : 0;
      if (lv > P.chg) chargeUp(lv);
    }
  }
  if ((P.chgOn || P.chg) && (P.fxT = (P.fxT || 0) - dt) <= 0) { P.fxT = .4; fxPlay("charge-loop", P.handX ?? P.x, P.handY ?? P.y - 28, { ang: P.aim, flip: Math.cos(P.aim) < 0, scale: P.chg > 1 ? 1.3 : 1 }) }
  if (P.rel && P.dash <= 0 && P.atkCd <= 0 && P.windT <= 0 && !P.cuts) chargedRelease(wp);
  if (P.queued && P.atkCd <= 0 && P.windT <= 0 && P.dash <= 0 && !P.cuts) { P.queued = 0; startSwing(wp, true) }
  if (P.windT > 0 && (P.windT -= dt) <= 0) meleeSwing(st, wp);
}
function chargeUp(lv) {
  P.chg = lv; const x = P.handX ?? P.x, y = P.handY ?? P.y - 28;
  if (lv > 1) { snd("sword-charged"); flash(.18, "#fff6d8"); ring(x, y, 4, 46, "#ffffff", .3, 4); sparks(x, y, 14, ["#ffffff", "#ffe9a8", CLS[me.ci].ac], 320); fxPlay("charge-full", x, y, { ang: P.aim, flip: Math.cos(P.aim) < 0, scale: 1 }) }
  else { snd("sword-charge", { rate: 1.25, vol: .7 }); ring(x, y, 4, 30, "#ffe9a8", .25, 3) }
}
// Charged slash: the stored level becomes a wide, heavy finisher.
function chargedRelease(wp) {
  P.swingLv = P.chg; P.rel = 0; P.chg = 0; P.queued = 0; P.mash = 0; P.combo = 2; P.comboT = 0;
  P.windT = CHG.wind; P.atkCd = CHG.wind + wp.rec[2];
}
// Commits to a swing: wind-up, then the hit, then recovery with no new swing.
function startSwing(wp, chain) {
  P.combo = chain ? (P.combo + 1) % 3 : 0; P.mash = 0; P.queued = 0; P.swingLv = 0;
  P.windT = wp.wind; P.atkCd = wp.wind + wp.rec[P.combo]; P.comboT = P.atkCd + MEL.grace;
}
function meleeSwing(st, wp) {
  const lv = P.swingLv || 0, fin = P.combo === 2, dashStrike = P.dashEnd > 0;
  P.atkT = .16; P.swingAt = T; P.hitSet = new Set(); P.swingM = (lv ? wp.m[0] * CHG.mult[lv] : wp.m[P.combo]) * (dashStrike ? 1.3 : 1); P.fin = fin; P.chgLv = lv; P.swingLv = 0;
  P.aim = assist(P.aim, wp.rng + 60, .5);
  const lunge = lv ? 20 + 8 * lv : fin ? 34 : 18; moveEnt(P, Math.cos(P.aim) * lunge, Math.sin(P.aim) * lunge, P.z > 0, 0);
  const cx0 = P.x, cy0 = P.y - 26, side = P.combo === 1 ? -1 : 1, col = CLS[me.ci].ac;
  slashFx(cx0, cy0, P.aim + side * .1, wp.rng, wp.arc * (fin ? 1.25 : 1), col, fin ? .28 : .2, fin ? 16 : 11);
  if (fin) slashFx(cx0, cy0, P.aim, wp.rng * .7, wp.arc, "rgba(255,255,255,.8)", .2, 6);
  for (let i = 0; i < 5; i++) { const a = P.aim + rand(-wp.arc / 2, wp.arc / 2); part({ x: cx0 + Math.cos(a) * wp.rng * .8, y: cy0 + Math.sin(a) * wp.rng * .8, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: .25, size: 3, col: "#ffffff", add: 1 }) }
  if (lv) { slashFx(cx0, cy0, P.aim, wp.rng * CHG.rng, wp.arc * CHG.arc, "#ffffff", .3, 10 + 6 * lv); ring(cx0, cy0, 6, wp.rng * CHG.rng, col, .25, 4); shake(.12 * lv); snd("charged-slash"); snd("swing-heavy", { rate: .8 }) }
  else { snd(fin ? "swing-heavy" : "swing", { rate: 1 + P.combo * .08 }); shake(fin ? .08 : .03) }
}
function meleeHits(st, wp) {
  if (!P.hitSet) return;
  const fin = P.fin, lv = P.chgLv, rng = wp.rng * (fin ? 1.15 : 1) * (lv ? CHG.rng : 1), arc = wp.arc * (fin ? 1.25 : 1) * (lv ? CHG.arc : 1);
  for (const e of allFoes()) {
    if (e.dead || P.hitSet.has(e)) continue;
    const ex = e.x, ey = e.y - (e.h || 40) / 2, d = dist(P.x, P.y - 26, ex, ey);
    if (d > rng + (e.r || 16)) continue;
    if (Math.abs(angDiff(Math.atan2(ey - (P.y - 26), ex - P.x), P.aim)) > arc / 2 + (e.r || 16) / Math.max(d, 1)) continue;
    P.hitSet.add(e); dealDmg(e, P.swingM, { kb: lv ? CHG.kb[lv] : fin ? 110 : 45, ang: P.aim, stop: lv ? CHG.stop[lv] : fin ? .09 : .045 });
  }
  // The slash itself deflects enemy projectiles it touches.
  for (const p of PROJ) {
    if (p.mine || !p.reflect) continue;
    const d = dist(P.x, P.y - 26, p.x, p.y); if (d > rng + 8) continue;
    if (Math.abs(angDiff(Math.atan2(p.y - (P.y - 26), p.x - P.x), P.aim)) > arc / 2 + .3) continue;
    reflectProj(p, false);
  }
}
function reflectProj(p, perfect) {
  const tgt = p.from && !p.from.dead ? p.from : null, sp = Math.hypot(p.vx, p.vy) * 1.6 + 120;
  const a = tgt ? Math.atan2(tgt.y - (tgt.h || 40) / 2 - p.y, tgt.x - p.x) : Math.atan2(-p.vy, -p.vx);
  p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.mine = true; p.refl = 1; p.mult = (p.dmgMult || 1) * (perfect ? 4 : 2.5); p.life = 2.5; p.tint = "#ffe27a"; p.hits = new Set();
  const lv = doParry({ x: p.x, y: p.y + 28 }, perfect); if (lv) { p.mult *= 1 + .6 * lv; p.tint = "#ffffff" } // a charged parry sends it back harder
}

/* ---------- Ranged attacks ---------- */
function shoot(o) { const p = Object.assign({ life: 1.6, r: 6, hits: new Set(), mult: 1, pierce: 0, mag: !!P.casting }, o); PROJ.push(p); return p }
function shootArrow(ch) {
  const full = ch > .9, a = assist(P.aim, 560, .3), sp = full ? 980 : 720, x = P.x + Math.cos(a) * 20, y = P.y - 28 + Math.sin(a) * 20;
  shoot({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kind: "arrow", mine: true, mult: full ? 2.6 : 1 + ch * .8, pierce: full ? 4 : 0, life: 1.2, r: 6, trail: full ? "#e9ffcf" : "#ffffff" });
  P.relAt = T; snd("arrow-shoot", { rate: full ? .85 : 1.1 }); if (full) { ring(x, y, 4, 30, "#e9ffcf", .25, 3); shake(.12) } P.vx -= Math.cos(a) * 60; P.vy -= Math.sin(a) * 60;
}
function magicBolt(m) {
  P.castAt = T;
  const a = assist(P.aim, 520, .4), x = P.x + Math.cos(a) * 22, y = P.y - 30 + Math.sin(a) * 22;
  shoot({ x, y, vx: Math.cos(a) * 470, vy: Math.sin(a) * 470, kind: "bolt", mine: true, mult: WPN.staff.m[0] * m, life: 1.3, r: 8, homing: 5, splash: 26, col: CLS[1].ac });
  snd("magic-cast", { rate: 1.3, vol: .7 }); glow(x, y, 26, "rgba(200,150,255,.8)", .15);
}
function castFireball(ch) { P.castAt = T; P.casting = 1; castFire(ch); P.casting = 0 }
function castFire(ch) {
  const cost = Math.round(12 + ch * 10); if (me.mp < cost) return; me.mp -= cost;
  const a = assist(P.aim, 600, .25), mageK = me.ci === 1 ? 1.3 : 1, r = 7 + ch * 9, x = P.x + Math.cos(a) * 26, y = P.y - 30 + Math.sin(a) * 26;
  shoot({ x, y, vx: Math.cos(a) * (360 + ch * 140), vy: Math.sin(a) * (360 + ch * 140), kind: "fire", mine: true, mult: (1.6 + ch * 2.4) * mageK, life: 1.6, r, boom: 50 + ch * 70, col: "#ff8a3a" });
  snd("fireball-cast", { rate: 1.2 - ch * .3 }); shake(.05 + ch * .15); glow(x, y, 40 + ch * 40, "rgba(255,160,80,.8)", .2);
}
function explode(x, y, R, mult, cols, mine) {
  shake(clamp(R / 260, .15, .6)); hitstop(.04); snd("fireball-explode", { vol: clamp(R / 100, .6, 1.3) });
  ring(x, y, 8, R, "#fff2c0", .3, 6); ring(x, y, 4, R * .75, cols[0], .45, 4); glow(x, y, R * 1.3, "rgba(255,170,80,.9)", .25);
  if (!FX.boom(x, y, R)) { burst(x, y, Math.round(R / 3), cols, R * 4, .6, 6, -40); for (let i = 0; i < R / 12; i++) smoke(x + rand(-R / 3, R / 3), y + rand(-R / 4, R / 4), "#6d5466", .35) }
  for (let i = 0; i < 6; i++) part({ x, y, vx: rand(-80, 80), vy: rand(-220, -90), life: rand(.6, 1.1), size: 4, col: "#ffd27a", g: 380, add: 1 });
  if (mine) for (const e of allFoes()) if (!e.dead && dist(x, y, e.x, e.y - (e.h || 40) / 2) < R + (e.r || 16)) dealDmg(e, mult, { kb: 90, stop: 0, ang: Math.atan2(e.y - y, e.x - x) });
}
function updProj(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; if (!p) continue; // a death or boss kill can clear PROJ mid-loop
    p.life -= dt;
    if (p.homing && p.mine) { let best = null, bd = 300; for (const e of allFoes()) { if (e.dead) continue; const d = dist(p.x, p.y, e.x, e.y - (e.h || 40) / 2); if (d < bd) { bd = d; best = e } } if (best) { const a = Math.atan2(best.y - (best.h || 40) / 2 - p.y, best.x - p.x), sp = Math.hypot(p.vx, p.vy), ca = Math.atan2(p.vy, p.vx), na = ca + clamp(angDiff(a, ca), -p.homing * dt, p.homing * dt); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp } }
    if (p.lob) { p.lt += dt; const k = p.lt / p.ld; p.x = lerp(p.sx, p.tx, k); p.y = lerp(p.sy, p.ty, k) - Math.sin(Math.PI * Math.min(1, k)) * p.arc; if (k >= 1) { p.land(p); PROJ.splice(i, 1) } continue }
    if (p.move) p.move(p, dt); // boss shot behaviours (curve, home, accelerate, bounce, split): bmove in js/bosses.js
    p.x += p.vx * dt; p.y += p.vy * dt;
    // trails
    if (p.kind === "fire") { part({ x: p.x + rand(-p.r / 2, p.r / 2), y: p.y + rand(-p.r / 2, p.r / 2), vx: -p.vx * .1, vy: -p.vy * .1 - 20, life: .35, size: Math.max(4, p.r * .7), col: pick(["#ffd27a", "#ff8a3a", "#ff5a3a"]), add: 1 }); if (Math.random() < .3) smoke(p.x, p.y, "#7a5a6a", .2) }
    else if (p.kind === "bolt") part({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-20, 20), life: .3, size: 4, col: pick(["#e6ccff", p.col || "#c58bff"]), add: 1 });
    else if (p.trail && Math.random() < .7) part({ x: p.x, y: p.y, life: .18, size: 2, col: p.tint || p.trail, add: 1 });
    else if (p.tint && Math.random() < .7) part({ x: p.x, y: p.y, life: .25, size: 4, col: p.tint, add: 1 });
    let gone = p.life <= 0;
    const tx = Math.floor(p.x / TS), ty = Math.floor((p.y + 20) / TS), tc = tileAt(tx, ty);
    if (!p.ghost && (tc === "T" || (tc === "#" && p.r > 9 && !p.mine))) gone = true;
    if (p.mine) {
      for (const e of allFoes()) {
        if (e.dead || p.hits.has(e)) continue;
        if (dist(p.x, p.y, e.x, e.y - (e.h || 40) / 2) < p.r + (e.r || 16)) {
          p.hits.add(e);
          if (p.boom) { P.casting = p.mag; explode(p.x, p.y, p.boom, p.mult, ["#ffd27a", "#ff8a3a", "#ff5a3a"], true); P.casting = 0; gone = true; break }
          dealDmg(e, p.mult, { refl: p.refl, mag: p.mag, kb: p.kind === "arrow" ? 40 : 30, ang: Math.atan2(p.vy, p.vx), stop: .03 });
          if (p.splash) { ring(p.x, p.y, 4, p.splash, p.col || "#c58bff", .25, 3); burst(p.x, p.y, 8, ["#e6ccff", "#c58bff"], 160, .3, 3) }
          if (p.pierce-- <= 0) { gone = true; break }
        }
      }
      if (gone && p.boom && p.life <= 0) { P.casting = p.mag; explode(p.x, p.y, p.boom * .8, p.mult * .8, ["#ffd27a", "#ff8a3a"], true); P.casting = 0 }
    } else if (!P.dead) {
      const bossShot = !!(p.from && p.from.boss); // a boss shot hits at body height even mid-jump
      if (dist(p.x, p.y, P.x, P.y - 28 - (bossShot ? 0 : P.z)) < p.r + 12) {
        if (P.parryT > 0 && p.reflect) { reflectProj(p, P.parryT > .1); continue }
        const r = hurtPlayer(p.dmg, { x: p.x, y: p.y + 28, onParry: null, noJump: bossShot }, p.reflect ? "proj" : "unparryable");
        if (r === "parry" && p.reflect) { reflectProj(p, false); continue }
        if (r) { gone = true; if (p.onHit) p.onHit(p) }
      }
    }
    if (gone) { if (p.onGone) p.onGone(p); if (p.kind === "fire" && p.life > 0 && !p.mine) explode(p.x, p.y, 40, 0, ["#ffd27a", "#ff8a3a"], false); else burst(p.x, p.y, 5, [p.tint || p.col || "#ffffff"], 120, .25, 3); PROJ.splice(i, 1) }
  }
}
function drawProj() {
  for (const p of PROJ) {
    const a = Math.atan2(p.vy, p.vx);
    if (p.lob) { shadow(lerp(p.sx, p.tx, p.lt / p.ld), lerp(p.sy, p.ty, p.lt / p.ld), p.r, .25) }
    cx.save(); cx.translate(Math.round(p.x), Math.round(p.y));
    switch (p.kind) {
      case "arrow": if (FX.proj(p, a)) break; cx.rotate(a); cx.fillStyle = p.tint || "#7a5a3a"; cx.fillRect(-14, -1, 20, 3); cx.fillStyle = p.tint || "#e8e8f0"; cx.fillRect(6, -3, 6, 7); cx.fillStyle = "#f4f0ff"; cx.fillRect(-16, -3, 4, 7); break;
      case "bolt": if (FX.proj(p, a)) break; { const g = cx.createRadialGradient(0, 0, 0, 0, 0, p.r * 2); g.addColorStop(0, "#ffffff"); g.addColorStop(.4, p.tint || p.col); g.addColorStop(1, "rgba(0,0,0,0)"); cx.globalCompositeOperation = "lighter"; cx.fillStyle = g; cx.fillRect(-p.r * 2, -p.r * 2, p.r * 4, p.r * 4) } break;
      case "fire": if (FX.proj(p, a)) break; { const r = p.r, f = Math.sin(T * 30) * 1.5; cx.globalCompositeOperation = "lighter"; const g = cx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2); g.addColorStop(0, "rgba(255,180,90,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.fillRect(-r * 2.2, -r * 2.2, r * 4.4, r * 4.4); cx.globalCompositeOperation = "source-over";
        cx.fillStyle = p.tint || "#ff5a3a"; cx.fillRect(-r, -r + 2, r * 2, r * 2 - 4); cx.fillRect(-r + 2, -r, r * 2 - 4, r * 2); cx.fillStyle = "#ffb347"; cx.fillRect(-r * .6 + f, -r * .6, r * 1.2, r * 1.2); cx.fillStyle = "#fff2c0"; cx.fillRect(-r * .3 + f, -r * .3, r * .6, r * .6) } break;
      case "crescent": cx.rotate(a); cx.globalCompositeOperation = "lighter"; cx.fillStyle = CLS[me.ci].ac; cx.beginPath(); cx.arc(-10, 0, p.r, -1.2, 1.2); cx.arc(-22, 0, p.r - 4, 1.1, -1.1, true); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(-10, 0, p.r, -.6, .6); cx.arc(-16, 0, p.r - 4, .5, -.5, true); cx.fill(); break;
      case "bfx": if (drawProjBfx(p)) break; // boss effect sprite (js/bosses.js); falls back to the square below
      default: { const col = p.tint || p.col || "#ff7a5a"; if (p.sprite && drawSpr(p.sprite, "idle", T, 0, p.r, false)) break; cx.fillStyle = "rgba(36,20,60,.5)"; cx.fillRect(-p.r - 2, -p.r - 2, p.r * 2 + 4, p.r * 2 + 4); cx.fillStyle = col; cx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); cx.fillStyle = "rgba(255,255,255,.7)"; cx.fillRect(-p.r * .5, -p.r * .5, p.r * .6, p.r * .6) }
    }
    cx.restore();
  }
}

/* ---------- Skills and ultimates ---------- */
function useSkill(st) { P.castAt = T; P.casting = 1; skillBody(st); P.casting = 0 }
function skillBody(st) {
  const c = CLS[me.ci], a = P.aim; P.skillCd = [5, 6, 4, 5, 7, 8, 6][me.ci];
  snd("magic-cast"); flash(.08, c.ac);
  switch (me.ci) {
    case 0: P.skillCd = 4.5; slashFx(P.x, P.y - 26, a, 80, 2.6, c.ac, .3, 18); shoot({ x: P.x, y: P.y - 26, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, kind: "crescent", mine: true, mult: 2.4, pierce: 99, r: 34, life: .7, ghost: 1 }); shake(.2); snd("swing-heavy"); break;
    case 1: { const R = 150; ring(P.x, P.y - 20, 10, R, "#cfeeff", .5, 8); ring(P.x, P.y - 20, 10, R * .7, "#ffffff", .4, 4); glow(P.x, P.y - 20, R, "rgba(180,230,255,.7)", .35); snd("ice-shatter");
      for (let i = 0; i < 24; i++) { const k = i / 24 * 6.283; part({ x: P.x, y: P.y - 20, vx: Math.cos(k) * 420, vy: Math.sin(k) * 420 * .6, life: .4, size: 6, col: pick(["#ffffff", "#bfe6ff", "#8fd0ff"]), drag: 5 }) }
      for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < R + (e.r || 16)) { dealDmg(e, 1.8, { kb: 80, stop: 0 }); e.frozen = 2.2 } shake(.3); hitstop(.06) } break;
    case 2: { let tgt = null, bd = 300; for (const e of allFoes()) { if (e.dead) continue; const d = dist(P.x, P.y, e.x, e.y); if (d < bd && Math.abs(angDiff(Math.atan2(e.y - P.y, e.x - P.x), a)) < 1) { bd = d; tgt = e } }
      smoke(P.x, P.y - 20, "#3b3150", .6); burst(P.x, P.y - 20, 14, ["#3b3150", "#6b5a8a"], 160, .5, 6);
      if (tgt) { const b = Math.atan2(tgt.y - P.y, tgt.x - P.x), nx = tgt.x + Math.cos(b) * ((tgt.r || 16) + 18), ny = tgt.y + Math.sin(b) * 6; if (sameGround(P.x, P.y, nx, ny)) { P.x = nx; P.y = ny } P.aim = b + Math.PI; dealDmg(tgt, 3, { critBonus: 1, kb: 80 }); slashFx(tgt.x, tgt.y - 30, P.aim, 46, 3, "#c0b0ff", .3, 12) }
      else moveEnt(P, Math.cos(a) * 180, Math.sin(a) * 180);
      smoke(P.x, P.y - 20, "#3b3150", .6); P.iframes = Math.max(P.iframes, .4); snd("dash", { rate: .7 }) } break;
    case 3: for (let i = -3; i <= 3; i++) { const b = a + i * .16; shoot({ x: P.x, y: P.y - 28, vx: Math.cos(b) * 760, vy: Math.sin(b) * 760, kind: "arrow", mine: true, mult: 1, pierce: 1, life: .9, trail: "#e9ffcf" }) } snd("arrow-shoot", { rate: .8 }); shake(.15); ring(P.x, P.y - 28, 6, 50, "#e9ffcf", .3, 3); break;
    case 4: P.spin = .9; P.spinT = 0; snd("swing-heavy", { rate: .8 }); break;
    case 5: { const R = 130, h = Math.round(st.mhp * .3); me.hp = Math.min(st.mhp, me.hp + h); popText(P.x, P.y - 80, "+" + h, "#7dffb0", true); snd("level-up", { rate: 1.4, vol: .6 });
      for (let i = 0; i < 30; i++) part({ x: P.x + rand(-20, 20), y: P.y + rand(-6, 6), vy: rand(-260, -120), life: rand(.5, 1), size: pick([4, 6]), col: pick(["#fff7c0", "#ffd45c", "#ffffff"]), add: 1 });
      glow(P.x, P.y - 40, 120, "rgba(255,240,170,.9)", .5); ring(P.x, P.y, 10, R, "#ffd45c", .5, 6);
      for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < R + (e.r || 16)) dealDmg(e, 1.7, { kb: 70, stop: 0, cols: ["#fff7c0", "#ffd45c"] }) } break;
    case 6: P.breath = .8; snd("fire-breath"); break;
  }
}
function updSkills(dt, st) { P.casting = 1; updSkillsBody(dt, st); P.casting = 0 }
function updSkillsBody(dt, st) {
  if (P.spin > 0) { P.spinT -= dt; P.aim += dt * 18; if (P.spinT <= 0) { P.spinT = .12; slashFx(P.x, P.y - 26, P.aim, 76, 3.4, CLS[4].ac, .2, 14); snd("swing", { rate: .9, vol: .6 }); for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < 80 + (e.r || 16)) dealDmg(e, .7, { kb: 50, stop: .02, ultGain: 1 }) } }
  if (P.breath > 0) {
    const a = P.aim, hx = P.x + Math.cos(a) * 20, hy = P.y - 30 + Math.sin(a) * 20;
    for (let i = 0; i < 4; i++) { const b = a + rand(-.35, .35), v = rand(300, 480); part({ x: hx, y: hy, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: rand(.3, .45), size: rand(6, 12), col: pick(["#ffd27a", "#ff8a3a", "#ff5a3a", "#fff2c0"]), drag: 2, grow: 20, add: 1 }) }
    P.breathT = (P.breathT || 0) - dt;
    if (P.breathT <= 0) { P.breathT = .1; for (const e of allFoes()) { if (e.dead) continue; const d = dist(hx, hy, e.x, e.y - 20); if (d < 170 && Math.abs(angDiff(Math.atan2(e.y - 20 - hy, e.x - hx), a)) < .45) { dealDmg(e, .35, { kb: 20, stop: 0, ultGain: .8, cols: ["#ffd27a", "#ff8a3a"] }); e.burn = 2 } } }
  }
  if (P.storm > 0) {
    P.stormT = (P.stormT || 0) - dt;
    for (let i = 0; i < 8; i++) { const b = T * 6 + i * .785, x = P.x + Math.cos(b) * 92, y = P.y - 26 + Math.sin(b) * 58; if (Math.random() < .3) part({ x, y, life: .2, size: 4, col: "#cfe6ff", add: 1 }) }
    if (P.stormT <= 0) { P.stormT = .15; for (const e of allFoes()) if (!e.dead && Math.abs(dist(P.x, P.y, e.x, e.y) - 90) < 40 + (e.r || 16)) dealDmg(e, .55, { kb: 30, stop: 0, ultGain: 0 }) }
  }
  if (P.cuts) {
    P.cuts.t -= dt; P.iframes = .3;
    if (P.cuts.t <= 0) {
      const e = P.cuts.list.shift();
      if (!e) { P.cuts = null; flash(.2); shake(.3) }
      else if (!e.dead) { P.cuts.t = .09; smoke(P.x, P.y - 20, "#3b3150", .5); { const nx = e.x - 30 * Math.sign(e.x - P.x || 1), ny = e.y + 4; if (sameGround(P.x, P.y, nx, ny)) { P.x = nx; P.y = ny } } P.aim = Math.atan2(e.y - P.y, e.x - P.x);
        slashFx(e.x, e.y - 30, rand(0, 6.28), 50, 3.6, "#d8ccff", .25, 10); dealDmg(e, 2.2, { critBonus: 1, kb: 10, stop: .03, ultGain: 0 }); snd("swing", { rate: 1.3 }) }
    }
  }
}
function useUlt(st) { P.castAt = T; P.casting = 1; ultBody(st); P.casting = 0 }
function ultBody(st) {
  const c = CLS[me.ci]; me.ult = 0; hitstop(.45); flash(.5, c.ac); shake(.5); FX.zoom = .12; snd("ultimate", { vol: 1.2 });
  if (window.UI) UI.banner(c.u, c.ac);
  ring(P.x, P.y, 10, 220, c.ac, .6, 8); ring(P.x, P.y, 10, 160, "#ffffff", .5, 4); glow(P.x, P.y - 30, 200, "rgba(255,255,255,.8)", .5);
  const tx = P.mx ?? P.x, ty = P.my ?? P.y;
  switch (me.ci) {
    case 0: P.storm = 4; break;
    case 1: for (let i = 0; i < 9; i++) setTimeout(() => meteor(tx + rand(-130, 130), ty + rand(-90, 90), 95, 3.2, "#ff8a3a"), 300 + i * 180); break;
    case 2: { const list = allFoes().filter(e => !e.dead && dist(P.x, P.y, e.x, e.y) < 520).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y)).slice(0, 8); while (list.length && list.length < 8) list.push(...list.slice(0, 8 - list.length)); P.cuts = { t: .3, list } } break;
    case 3: FX.play("arrow-rain", tx, ty, { back: true }); HAZ.push({ kind: "rain", x: tx, y: ty, r: 160, life: 3.2, t: 0, tick: 0 }); break;
    case 4: P.fury = 9; burst(P.x, P.y - 30, 40, ["#ff5a4a", "#ffb0a0", "#ffffff"], 400, .7, 6); break;
    case 5: { me.hp = st.mhp; let n = 0; for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < 560) setTimeout(() => pillar(e), 250 + (n++) * 90) } break;
    case 6: { P.z = 1; P.vz = 620; P.wyrm = { tx: clamp(tx, P.x - 340, P.x + 340), ty: clamp(ty, P.y - 340, P.y + 340), sx: P.x, sy: P.y }; P.iframes = 2 } break;
  }
}
function meteor(x, y, R, mult, col) {
  HAZ.push({ kind: "mark", x, y, r: R, life: .7, t: 0, col: "rgba(255,120,60,.5)", done: h => { P.casting = 1; explode(x, y, R, mult, ["#ffd27a", "#ff8a3a", "#ff5a3a"], true); P.casting = 0 } });
  if (!FX.play("meteor", x, y)) for (let i = 0; i < 1; i++) part({ x: x - 160, y: y - 420, vx: 160 / .7, vy: 420 / .7, life: .7, size: 16, col: "#ff8a3a", kind: "sq", add: 1, front: true });
}
function pillar(e) {
  if (!e || e.dead) return; FX.play("divine-judgment", e.x, e.y); ring(e.x, e.y, 6, 70, "#fff2a8", .5, 6); glow(e.x, e.y - 60, 90, "rgba(255,245,190,.9)", .5);
  for (let i = 0; i < 26; i++) part({ x: e.x + rand(-18, 18), y: e.y - rand(0, 220), vy: -rand(40, 200), life: rand(.3, .7), size: pick([4, 6, 8]), col: pick(["#ffffff", "#fff2a8", "#ffd45c"]), add: 1, front: true });
  dealDmg(e, 4, { kb: 40, stop: .05, mag: 1, cols: ["#fff2a8", "#ffffff"] }); snd("hit-crit", { rate: .8 });
}
// Boss waves, lines and pools hit a jumping hero too; only rolling (i-frames) or moving away dodges them.
const bossHaz = h => !!(h.from && h.from.boss);
function updHaz(dt) {
  if (P.wyrm) { // Dragon Knight leap: rise, glide to the target, crash down.
    const w = P.wyrm; P.x = lerp(P.x, w.tx, 1 - Math.exp(-4 * dt)); P.y = lerp(P.y, w.ty, 1 - Math.exp(-4 * dt)); P.z = Math.max(P.z, 1);
    part({ x: P.x + rand(-10, 10), y: P.y - P.z - 20, vy: 60, life: .3, size: 6, col: pick(["#ff8a3a", "#ffd27a"]), add: 1 });
    if (P.vz < 0 && P.z < 30) { P.wyrm = null; P.z = 0; P.vz = 0; if (!sameGround(w.sx, w.sy, P.x, P.y)) { P.x = w.sx; P.y = w.sy } /* never lands across a cliff or channel */ P.casting = 1; explode(P.x, P.y, 170, 4.2, ["#ffd27a", "#ff8a3a", "#ff5a3a"], true); P.casting = 0; FX.play("wyrm-descent", P.x, P.y, { back: true }); ring(P.x, P.y, 20, 260, "#ff9a4a", .7, 10); shake(.8) }
  }
  for (let i = HAZ.length - 1; i >= 0; i--) {
    const h = HAZ[i]; if (!h) continue; // same for HAZ
    h.t += dt;
    if (h.kind === "wave") { h.r += h.sp * dt; if (!h.hit && (bossHaz(h) || P.z < 10) && Math.abs(dist(h.x, h.y, P.x, P.y) - h.r) < h.w / 2 + 6 && (!h.arc || Math.abs(angDiff(Math.atan2(P.y - h.y, P.x - h.x), h.ang)) < h.arc)) { if (hurtPlayer(h.dmg, h, "area")) h.hit = true } }
    else if (h.kind === "line") { h.d += h.sp * dt; const px = h.x + Math.cos(h.ang) * h.d, py = h.y + Math.sin(h.ang) * h.d; h.px = px; h.py = py; if (!h.hit && (bossHaz(h) || P.z < 10)) { const qx = P.x - px, qy = P.y - py, along = qx * Math.cos(h.ang) + qy * Math.sin(h.ang), side = -qx * Math.sin(h.ang) + qy * Math.cos(h.ang); if (Math.abs(along) < 16 && Math.abs(side) < h.len / 2) { if (hurtPlayer(h.dmg, { x: px, y: py }, "area")) h.hit = true } } if (Math.random() < .6) part({ x: px + rand(-h.len / 2, h.len / 2) * -Math.sin(h.ang), y: py + rand(-h.len / 2, h.len / 2) * Math.cos(h.ang), vy: -rand(40, 100), life: .4, size: 4, col: pick(h.cols), g: 200 }) }
    else if (h.kind === "pool") { h.tick -= dt; if (h.tick <= 0 && dist(h.x, h.y, P.x, P.y) < h.r && (bossHaz(h) || P.z < 10)) { h.tick = .5; hurtPlayer(h.dmg, null, "area") } if (Math.random() < .3) part({ x: h.x + rand(-h.r, h.r) * .8, y: h.y + rand(-h.r, h.r) * .45, vy: -rand(20, 50), life: .8, size: 4, col: pick(h.cols), a: .5 }) }
    else if (h.kind === "rain") { h.tick -= dt; for (let k = 0; k < 3; k++) part({ x: h.x + rand(-h.r, h.r), y: h.y + rand(-h.r * .6, h.r * .6) - 200, vy: 1400, life: .14, size: 3, col: "#e9ffcf", kind: "spark", add: 1, front: true }); if (h.tick <= 0) { h.tick = .14; for (const e of allFoes()) if (!e.dead && dist(h.x, h.y, e.x, e.y) < h.r + (e.r || 16)) dealDmg(e, .5, { kb: 5, stop: 0, ultGain: 0, mag: 1 }) } }
    else if (h.kind === "mark" && h.t >= h.life) { h.done && h.done(h) }
    if (h.t >= h.life) HAZ.splice(i, 1);
  }
}
function drawHaz() {
  FX.draw(true); // ground effects under the characters (js/fx.js)
  for (const h of HAZ) {
    if (h.bfx && drawHazBfx(h)) continue; // boss hazards drawn from the boss atlas (js/bosses.js)
    const k = h.t / h.life;
    if (h.kind === "wave") { cx.strokeStyle = h.col || "rgba(255,240,210,.9)"; cx.lineWidth = h.w * (1 - k * .5); cx.globalAlpha = 1 - k * .6; cx.beginPath(); if (h.arc) cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, h.ang - h.arc, h.ang + h.arc); else cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, 6.283); cx.stroke(); cx.globalAlpha = 1 }
    else if (h.kind === "mark") { cx.fillStyle = h.col; cx.globalAlpha = .4 + .4 * k; cx.beginPath(); cx.ellipse(h.x, h.y, h.r * k, h.r * k * .6, 0, 0, 6.283); cx.fill(); cx.globalAlpha = .8; cx.strokeStyle = h.col; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, 6.283); cx.stroke(); cx.globalAlpha = 1 }
    else if (h.kind === "pool") { cx.globalAlpha = .45 * Math.min(1, (h.life - h.t) * 2); cx.fillStyle = h.fill; cx.beginPath(); cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, 6.283); cx.fill(); cx.globalAlpha = 1 }
    else if (h.kind === "rain") { cx.strokeStyle = "rgba(233,255,207,.6)"; cx.lineWidth = 3; cx.setLineDash([12, 8]); cx.beginPath(); cx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, 6.283); cx.stroke(); cx.setLineDash([]) }
    else if (h.kind === "line") { cx.save(); cx.translate(h.px, h.py); cx.rotate(h.ang); cx.fillStyle = h.fill || "rgba(240,200,140,.7)"; cx.fillRect(-12, -h.len / 2, 24, h.len); cx.restore() }
  }
}

/* ---------- Loot, items, levels ---------- */
function dropLoot(x, y, gold, xp) {
  const n = Math.min(12, Math.ceil(gold / 6));
  for (let i = 0; i < n; i++) LOOT.push({ x, y, z: 10, vx: rand(-120, 120), vy: rand(-90, 90), vz: rand(150, 260), kind: "coin", v: Math.ceil(gold / n), t: 0 });
  const m = Math.min(10, Math.ceil(xp / 8));
  for (let i = 0; i < m; i++) LOOT.push({ x, y, z: 10, vx: rand(-100, 100), vy: rand(-80, 80), vz: rand(120, 220), kind: "xp", v: Math.ceil(xp / m), t: 0 });
  if (Math.random() < .07) LOOT.push({ x, y, z: 10, vx: rand(-60, 60), vy: rand(-60, 60), vz: 200, kind: pick(["hp", "hp", "mp"]), v: 1, t: 0 });
}
function updLoot(dt) {
  for (let i = LOOT.length - 1; i >= 0; i--) {
    const l = LOOT[i]; l.t += dt;
    if (l.z > 0 || l.vz > 0) { l.vz -= 900 * dt; l.z = Math.max(0, l.z + l.vz * dt); if (l.z === 0) { l.vz = l.vz < -80 ? -l.vz * .4 : 0 } }
    l.vx *= Math.exp(-4 * dt); l.vy *= Math.exp(-4 * dt);
    const d = dist(l.x, l.y, P.x, P.y - 10);
    if (l.t > .45 && d < 150 && !P.dead) { const a = Math.atan2(P.y - 10 - l.y, P.x - l.x), s = 520 * (1 - d / 170) + 140; l.vx = Math.cos(a) * s; l.vy = Math.sin(a) * s }
    l.x += l.vx * dt; l.y += l.vy * dt;
    if (l.t > .45 && d < 18) {
      LOOT.splice(i, 1);
      if (l.kind === "coin") { me.gold += l.v; snd("coin", { vol: .5, rate: rand(.95, 1.15) }); part({ x: P.x, y: P.y - 40, vy: -60, life: .4, size: 4, col: "#ffd86b", add: 1 }) }
      else if (l.kind === "xp") { gainXp(l.v); part({ x: P.x, y: P.y - 40, vy: -60, life: .4, size: 4, col: "#8affd0", add: 1 }) }
      else { me.items[l.kind]++; popText(P.x, P.y - 70, "+1 " + ITEMS[l.kind].n, "#ffffff"); snd("chest", { vol: .6 }) }
    }
  }
}
function drawLoot() {
  for (const l of LOOT) {
    shadow(l.x, l.y, 5, .2); const y = Math.round(l.y - l.z - 6 + Math.sin(l.t * 6) * 1.5);
    if (l.kind === "coin") { const w = Math.abs(Math.cos(l.t * 6)) * 6 + 2; cx.fillStyle = "#a8701a"; cx.fillRect(Math.round(l.x - w / 2), y - 6, w, 12); cx.fillStyle = "#ffd86b"; cx.fillRect(Math.round(l.x - w / 2 + 1), y - 5, Math.max(1, w - 2), 10) }
    else if (l.kind === "xp") { cx.globalCompositeOperation = "lighter"; cx.fillStyle = "#5affc8"; cx.fillRect(Math.round(l.x) - 3, y - 3, 6, 6); cx.fillStyle = "rgba(90,255,200,.35)"; cx.fillRect(Math.round(l.x) - 6, y - 6, 12, 12); cx.globalCompositeOperation = "source-over" }
    else drawItemIcon(l.kind, l.x - 12, y - 18, 24);
  }
}
function gainXp(v) {
  me.xp += v; let up = false;
  while (me.xp >= xpNeed(me.lvl)) { me.xp -= xpNeed(me.lvl); me.lvl++; me.sp += 3; up = true }
  if (up) {
    const st = stats(); me.hp = st.mhp; me.mp = st.mmp; heroPose("levelup", .8); snd("level-up"); flash(.3, "#fff2a8"); slowmo(.4, .5);
    popText(P.x, P.y - 90, "LEVEL " + me.lvl + "!", "#ffe27a", true); ring(P.x, P.y, 10, 140, "#ffe27a", .7, 6);
    for (let i = 0; i < 50; i++) part({ x: P.x + rand(-24, 24), y: P.y + rand(-4, 4), vy: -rand(120, 320), vx: rand(-20, 20), life: rand(.6, 1.2), size: pick([4, 6]), col: pick(["#ffe27a", "#ffffff", "#8affd0"]), add: 1, front: true });
    glow(P.x, P.y - 40, 160, "rgba(255,240,170,.9)", .6); if (window.UI) { UI.banner("Level " + me.lvl, "#ffe27a", "+3 stat points · spend them in the menu (Tab)"); UI.save() }
  }
}
const ITEMS = { hp: { n: "Health Potion", d: "Restores 50% HP", c: "#e0566b" }, mp: { n: "Mana Potion", d: "Restores 60% MP", c: "#5a8ae0" }, elixir: { n: "Elixir", d: "Restores all HP and MP, and fills 50% Ultimate", c: "#ffd45c" } };
function useItem(k) {
  if (P.dead || !me.items[k]) { if (!P.dead) { popText(P.x, P.y - 70, "No " + ITEMS[k].n + "s", "#cccccc"); snd("error") } return }
  const st = stats(); me.items[k]--; heroPose("drink", .5); snd("potion");
  if (k === "hp") me.hp = Math.min(st.mhp, me.hp + st.mhp * .5);
  if (k === "mp") me.mp = Math.min(st.mmp, me.mp + st.mmp * .6);
  if (k === "elixir") { me.hp = st.mhp; me.mp = st.mmp; me.ult = Math.min(100, me.ult + 50) }
  const col = ITEMS[k].c; for (let i = 0; i < 20; i++) part({ x: P.x + rand(-16, 16), y: P.y - rand(0, 50), vy: -rand(40, 140), life: rand(.4, .8), size: 4, col: pick([col, "#ffffff"]), add: 1 });
  ring(P.x, P.y, 6, 50, col, .4, 4); popText(P.x, P.y - 80, ITEMS[k].n, col);
}
function drawItemIcon(k, x, y, s) {
  const order = SPR._items, im = IMG.items;
  if (im && order && order.indexOf(k === "hp" ? "hp-potion" : k === "mp" ? "mp-potion" : k) >= 0) { const i = order.indexOf(k === "hp" ? "hp-potion" : k === "mp" ? "mp-potion" : k); cx.drawImage(im, i * 16, 0, 16, 16, Math.round(x), Math.round(y), s, s); return }
  const c = ITEMS[k] ? ITEMS[k].c : "#ffd86b", u = s / 8;
  cx.fillStyle = "#3b2a4a"; cx.fillRect(x + 3 * u, y, 2 * u, 2 * u); cx.fillRect(x + u, y + 2 * u, 6 * u, 6 * u);
  cx.fillStyle = c; cx.fillRect(x + 2 * u, y + 3 * u, 4 * u, 4 * u); cx.fillStyle = "#ffffffaa"; cx.fillRect(x + 2.5 * u, y + 3.5 * u, u, u);
}

/* ---------- NPC drawing (procedural, recoloured per NPC, drawn in code at 2x) ---------- */
// Class weapon in a hand at (hx, by), in art pixels. Shared by the NPCs and the hero sprite.
function drawWpn(R, w, ac, hx, by, dir) {
  switch (w) {
    case "sword": R("#e6eaf2", hx, by - 14, 2, 13); R("#c9a227", hx - 1, by - 2, 4, 2); R("#6b4423", hx, by, 2, 3); break;
    case "staff": R("#6b4423", hx, by - 16, 2, 20); R(ac, hx - 1, by - 19, 4, 4); R("#ffffff", hx, by - 18, 1, 1); break;
    case "dagger": R("#e6eaf2", hx, by - 6, 2, 6); R("#6b4423", hx, by, 2, 3); break;
    case "bow": R("#8b5a2b", hx, by - 12, 2, 3); R("#8b5a2b", hx + 1, by - 9, 2, 12); R("#8b5a2b", hx, by + 3, 2, 3); R("#eee", hx + 3, by - 9, 1, 12); break;
    case "axe": R("#6b4423", hx, by - 14, 2, 17); R("#c7ccd8", hx - 3, by - 14, 6, 6); R("#ffffff", hx - 2, by - 13, 1, 4); break;
    case "mace": { R("#6b4423", hx, by - 10, 2, 12); R("#f2d16b", hx - 2, by - 14, 6, 5); const sx = dir === 2 ? 5 : -9; R("#e8e8f0", sx, by - 6, 4, 8); R("#c9a227", sx + 1, by - 4, 2, 4); break }
    case "spear": R("#6b4423", hx, by - 20, 2, 24); R("#e6eaf2", hx - 1, by - 24, 4, 5); break;
  }
}
function drawChar(c, x, y, dir, moving, o, tm, extra) {
  x = Math.round(x); y = Math.round(y);
  const w = moving ? Math.round(Math.sin(tm * 14) * 2) : 0, b = moving ? -Math.abs(Math.round(Math.sin(tm * 14))) : (Math.sin(tm * 2.5) > 0 ? -1 : 0);
  const R = (col, px, py, ww, hh) => { c.fillStyle = o.sil || col; c.fillRect(x + px, y + py, ww, hh) };
  const hx = dir === 2 ? -8 : 7, by = -12 + b, arm = moving ? Math.round(Math.sin(tm * 14) * 2) : 0;
  const wp = () => { if (!o.noW) drawWpn(R, o.w, o.ac, hx, by, dir) };
  if (dir === 1) wp();
  if (o.cape && dir !== 1) { if (dir === 0) { R("#0006", -6, -14 + b, 1, 9); R(o.ac, 5, -14 + b, 1, 9) } else R(o.ac, dir === 2 ? 2 : -6, -14 + b, 4, 10) }
  R("#2a2540", -4, -7 + (w > 0 ? -1 : 0), 3, 7); R("#2a2540", 1, -7 + (w < 0 ? -1 : 0), 3, 7);
  R("#4a3a2a", -4, -1 + (w > 0 ? -1 : 0), 3, 1); R("#4a3a2a", 1, -1 + (w < 0 ? -1 : 0), 3, 1);
  R(o.out, -5, -15 + b, 10, 9); R("#00000040", -5, -9 + b, 10, 1);
  R(o.out, -7, -14 + b + arm, 2, 3); R(o.out, 5, -14 + b - arm, 2, 3); R("#f2c7a0", -7, -11 + b + arm, 2, 3); R("#f2c7a0", 5, -11 + b - arm, 2, 3);
  R("#ffffff30", -4, -14 + b, 2, 6); R("#2a224060", 3, -14 + b, 2, 8); R("#c9a227", -5, -8 + b, 10, 1);
  if (o.cape && dir === 1) R(o.ac, -5, -15 + b, 10, 11);
  R("#f2c7a0", -4, -23 + b, 8, 8);
  R(o.hair, -5, -24 + b, 10, 4); R(o.hair, -5, -21 + b, 1, 4); R(o.hair, 4, -21 + b, 1, 4); R(o.hair, -3, -26 + b, 2, 2); R(o.hair, 1, -27 + b, 2, 3);
  if (dir === 1) R(o.hair, -5, -24 + b, 10, 10);
  else { const e = dir === 0 ? [-2, 1] : [dir === 2 ? -3 : 2]; e.forEach(ex => R("#2a2236", ex, -19 + b, 1, 2)) }
  if (dir !== 1) wp();
}
// The weapon arcs through the swing with a bright smear behind it (Moonshire-style readable attacks).
const BLADE = { sword: [34, 4, "#e6eaf2"], dagger: [20, 3, "#e6eaf2"], axe: [36, 4, "#c7ccd8", 12], mace: [30, 3, "#f2d16b", 10], spear: [52, 3, "#e6eaf2"] };
function drawSwing(w) {
  const bl = BLADE[w]; if (!bl) return;
  const wp = WPN[w], fin = P.fin, dur = .16, k = clamp(1 - P.atkT / dur, 0, 1), e = 1 - (1 - k) ** 3;
  const half = wp.arc * (fin ? 1.25 : 1) / 2, side = P.combo === 1 ? -1 : 1, a0 = P.aim - side * half, a = a0 + side * 2 * half * e;
  const px = P.handX ?? P.x + Math.cos(P.aim) * 6, py = P.handY ?? P.y - 26 - P.z, L = bl[0] * (fin ? 1.2 : 1), S = Math.max(L * 1.35, fin ? 62 : 52); // smear crescent about 2.5x hero height (Moonshire)
  if (FX.swing(w, px, py, a)) return; // weapon sprite; the smear is the pixelfx sheet started by slashFx (js/fx.js)
  // smear
  const t0 = a - side * Math.min(1.1, Math.abs(a - a0)); // the smear trails the blade by up to ~1 radian
  cx.fillStyle = fin ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.3)"; cx.beginPath(); cx.arc(px, py, S, Math.min(t0, a), Math.max(t0, a)); cx.arc(px, py, S * .5, Math.max(t0, a), Math.min(t0, a), true); cx.fill();
  cx.fillStyle = CLS[me.ci].ac + "88"; cx.beginPath(); cx.arc(px, py, S + 4, Math.min(a, a - side * .5), Math.max(a, a - side * .5)); cx.arc(px, py, S * .7, Math.max(a, a - side * .5), Math.min(a, a - side * .5), true); cx.fill();
  // blade
  cx.save(); cx.translate(Math.round(px), Math.round(py)); cx.rotate(a);
  cx.fillStyle = "#1a1230"; cx.fillRect(4, -bl[1] / 2 - 1, L - 2, bl[1] + 2);
  cx.fillStyle = "#6b4423"; cx.fillRect(0, -1, 8, 3); cx.fillStyle = "#c9a227"; cx.fillRect(7, -bl[1] / 2 - 2, 2, bl[1] + 4);
  cx.fillStyle = bl[2]; cx.fillRect(9, -bl[1] / 2, L - 8, bl[1]); cx.fillStyle = "#ffffff"; cx.fillRect(9, -bl[1] / 2, L - 10, 1);
  if (bl[3]) { cx.fillStyle = "#1a1230"; cx.fillRect(L - bl[3] - 1, -bl[3] / 2 - 1, bl[3] + 2, bl[3] + 2); cx.fillStyle = bl[2]; cx.fillRect(L - bl[3], -bl[3] / 2, bl[3], bl[3]); cx.fillStyle = "#ffffff"; cx.fillRect(L - bl[3], -bl[3] / 2, bl[3], 2) }
  cx.restore();
}
/* ---------- Hero drawing: sprite atlas made by tools/hero/build.js (assets/sprites/hero.png + hero.json) ---------- */
const HERO = { j: null, im: null, tint: {} };
fetch("assets/sprites/hero.json").then(r => r.json()).then(j => { const im = new Image(); im.onload = () => { HERO.j = j; HERO.im = im }; im.src = j.file }).catch(() => { });
function heroTint(col) { // flat-colour silhouette of the atlas, for dash ghosts
  if (!HERO.tint[col]) { const w = document.createElement("canvas"); w.width = HERO.im.width; w.height = HERO.im.height; const g = w.getContext("2d"); g.drawImage(HERO.im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, w.width, w.height); HERO.tint[col] = w }
  return HERO.tint[col];
}
const faceOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * .9 ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
// Animation for a facing: its own down/up art if the sheet has it, else the side art mirrored toward the aim.
function heroAnim(base, d) {
  const A = HERO.j.anims, k = ["down", "up", "right", "right"][d];
  if (A[base + "-" + k]) return { a: base + "-" + k, flip: d === 2 };
  if (A[base + "-right"]) return { a: base + "-right", flip: d === 2 || d < 2 && Math.cos(P.aim) < 0 };
  return { a: A[base + "-down"] ? base + "-down" : base, flip: false };
}
const heroLoop = a => { const A = HERO.j.anims[a]; return Math.floor(T * 1000 / A.ms) % A.frames };
const heroProg = (a, k) => Math.min(HERO.j.anims[a].frames - 1, Math.max(0, Math.floor(k * HERO.j.anims[a].frames)));
// One-shot poses (drink, pickup, levelup, hurt) play over idle and run.
function heroPose(n, dur) { P.pose = { n, at: T, dur } }
// Picks the frame for the hero's current state. wpn: draw the class weapon in hand.
function heroFrame() {
  const age = k => T - (P[k] ?? -9), f = (b, d, i, wpn) => { const r = heroAnim(b, d); r.i = i ?? heroLoop(r.a); r.wpn = wpn; return r };
  const d = P.spin > 0 || P.cuts ? faceOf(Math.cos(P.aim), Math.sin(P.aim)) : P.dir, guard = me.ci === 5 && (act("parry") || MOUSE.r);
  if (P.dead) return f("death", 0, heroProg("death-down", age("deadAt") / .78));
  if (age("rollAt") < .3) { const r = heroAnim("roll", faceOf(P.dashV[0], P.dashV[1])); r.i = heroProg(r.a, age("rollAt") / .3); return r }
  const ps = P.pose; if (ps && T - ps.at < ps.dur && (ps.n === "hurt" || !P.mv)) { const r = f(ps.n, d, 0, ps.n === "hurt"); r.i = heroProg(r.a, (T - ps.at) / ps.dur); return r }
  if (P.wyrm || P.z > 0 || P.hop) return f("jump", d, P.plunge || P.wyrm && P.vz < 0 ? 3 : age("jumpAt") < .05 ? 0 : P.vz > 150 ? 1 : P.vz > -60 ? 2 : 3, 1);
  if (age("landAt") < .1) return f("jump", d, 4, 1);
  if (P.spin > 0 || P.cuts) return f("attack", d, 1);
  if (P.windT > 0) return f("charge", d, 0, 1); // melee wind-up
  if (age("swingAt") < .22) return f("attack", d, heroProg(heroAnim("attack", d).a, age("swingAt") / .22));
  if (P.breath > 0) return f("cast", d, 2);
  if (P.fireCh >= 0 || P.bowCh >= 0 || P.chgOn) return f("charge", d, Math.floor(T * 6) % 2, 1);
  if (age("relAt") < .15) return f("charge", d, 2, 1);
  if (age("castAt") < .3) return f("cast", d, heroProg("cast-right", age("castAt") / .3), 1);
  if (P.counter > 1) return f("guard", d, 2, 1);
  if (P.parryT > 0 || guard) return f("guard", d, guard && P.parryT <= 0 ? 1 : heroProg("guard-right", (.2 - P.parryT) / .2 * .66), 1);
  if (P.mv) return f("run", d, undefined, 1);
  if (age("stopAt") < .24) return f("stop", d, heroProg(heroAnim("stop", d).a, age("stopAt") / .24), 1);
  return f("idle", d, undefined, 1);
}
// Draws frame fr ({ a, i, flip, wpn }) with the feet at (x, y), s screen px per art pixel. Returns the hand position, or null if not loaded.
function drawHero(g, x, y, s, fr, w, ac, o = {}) {
  if (!HERO.im) return null;
  const j = HERO.j, A = j.anims[fr.a], r = A.rects[fr.i], h = A.hand[fr.i], fl = fr.flip ? -1 : 1, sq = o.sq || 0, back = fr.a.endsWith("-up");
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s * fl * (1 + sq), s * (1 - sq));
  const wp = () => { if (!fr.wpn || !w || o.tint) return; if (FX.inHand(g, w, h[0], h[1], fr.a.startsWith("guard"))) return; const ol = j.palette.outline;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawWpn((c, px, py, ww, hh) => { g.fillStyle = ol; g.fillRect(px + dx, py + dy, ww, hh) }, w, ac, h[0], h[1], 3);
    drawWpn((c, px, py, ww, hh) => { g.fillStyle = c; g.fillRect(px, py, ww, hh) }, w, ac, h[0], h[1], 3) };
  if (back) wp();
  g.drawImage(o.tint ? heroTint(o.tint) : HERO.im, r[0], r[1], r[2], r[3], -j.anchor[0], -j.anchor[1], r[2], r[3]);
  if (!back) wp();
  g.restore();
  return [x + h[0] * s * fl, y + h[1] * s];
}
// Charge indicator: a glow at the hand (unless js/fx.js draws the charge) and two pips under the hero.
function drawCharge() {
  const lv = P.chg, hx = P.handX, hy = P.handY;
  if (!fxOn() && hx !== undefined) {
    const r = 8 + 7 * lv + Math.sin(T * (lv > 1 ? 26 : 12)) * 2, g = cx.createRadialGradient(hx, hy, 0, hx, hy, r);
    g.addColorStop(0, lv > 1 ? "rgba(255,255,255,.95)" : "rgba(255,240,200,.8)"); g.addColorStop(.5, lv ? CLS[me.ci].ac + "aa" : CLS[me.ci].ac + "55"); g.addColorStop(1, "rgba(0,0,0,0)");
    cx.globalCompositeOperation = "lighter"; cx.fillStyle = g; cx.fillRect(hx - r, hy - r, r * 2, r * 2); cx.globalCompositeOperation = "source-over";
  }
  const k = P.held ? clamp((P.chgT - (lv ? CHG.half : 0)) / (CHG.half), 0, 1) : 0, x = Math.round(P.x) - 9, y = Math.round(P.y) + 8;
  for (let i = 0; i < 2; i++) {
    cx.fillStyle = "#1a1230"; cx.fillRect(x + i * 10, y, 8, 5); cx.fillStyle = "rgba(255,255,255,.25)"; cx.fillRect(x + 1 + i * 10, y + 1, 6, 3);
    cx.fillStyle = lv > 1 ? "#ffffff" : "#ffe27a"; const fw = i < lv ? 6 : i === lv ? Math.floor(6 * k) : 0; if (fw) cx.fillRect(x + 1 + i * 10, y + 1, fw, 3);
  }
}
function drawPlayer() {
  if (!HERO.im) return;
  const w = CLS[me.ci].w, fr = heroFrame();
  for (const g of GHOST) if (g.f) { cx.globalAlpha = g.t / .22 * .45; drawHero(cx, g.x, g.y - g.z, SPRS, g.f, w, null, { tint: CLS[me.ci].ac }) }
  cx.globalAlpha = 1; P.lastF = fr;
  shadow(P.x, P.y, 13 * (1 - Math.min(.5, P.z / 120)), .3);
  if (P.fury > 0) { glow(P.x, P.y - 30, 50, "rgba(255,80,60,.35)", .05) }
  const blink = P.iframes > 0 && P.dash <= 0 && !P.cuts && !P.dead && Math.floor(T * 20) % 2 === 0;
  if (blink) cx.globalAlpha = .45;
  const lean = P.atkT > 0 ? [Math.cos(P.aim) * 3, Math.sin(P.aim) * 2] : [0, 0];
  const swing = P.atkT > 0 && !WPN[w].ranged, hand = drawHero(cx, P.x + lean[0], P.y - P.z + lean[1], SPRS, fr, swing ? null : w, CLS[me.ci].ac, { sq: P.sq + (P.z > 0 ? -.08 : 0) });
  cx.globalAlpha = 1;
  if (P.dead) return;
  [P.handX, P.handY] = hand;
  if (swing) drawSwing(w);
  if (P.chg || P.chgOn) drawCharge();
  if (P.parryT > 0) { cx.strokeStyle = "rgba(255,246,216,.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(P.x, P.y - 28 - P.z, 26, 0, 6.283); cx.stroke() }
  if (P.fireCh >= 0) { const r = 6 + P.fireCh * 10, hx = P.x + Math.cos(P.aim) * 24, hy = P.y - 30 - P.z + Math.sin(P.aim) * 24; glow(hx, hy, r * 3, "rgba(255,170,80,.5)", .03); cx.fillStyle = "#ff8a3a"; cx.fillRect(hx - r, hy - r, r * 2, r * 2); cx.fillStyle = "#fff2c0"; cx.fillRect(hx - r / 2, hy - r / 2, r, r) }
  if (P.bowCh >= 0) { const k = Math.min(1, P.bowCh / .9); cx.strokeStyle = k >= 1 ? "#e9ffcf" : "rgba(255,255,255,.5)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y - 28, 30, P.aim - .3 * (1 - k) - .1, P.aim + .3 * (1 - k) + .1); cx.stroke() }
  if (P.storm > 0) for (let i = 0; i < 8; i++) { const b = T * 6 + i * .785, x = P.x + Math.cos(b) * 92, y = P.y - 26 + Math.sin(b) * 58; cx.save(); cx.translate(x, y); cx.rotate(b + 1.57); cx.fillStyle = "#e6f2ff"; cx.fillRect(-2, -14, 4, 22); cx.fillStyle = CLS[0].ac; cx.fillRect(-4, 6, 8, 3); cx.restore() }
}
