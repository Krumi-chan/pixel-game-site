/* Eternal Realms gameplay: classes, player, combat (slash-parry, dash, jump, fireball, skills, ultimates), projectiles, hazards, loot.
   Uses js/engine.js. Enemies and bosses live in js/foes.js; screens, HUD, shops and saving in js/ui.js. */
const snd = (n, o) => { try { if (window.AUDIO) AUDIO.sfx(n, o) } catch (e) { } };
const CLS = [
  { n: "Swordsman", w: "sword", ac: "#6fb4ff", s: [120, 50, 14, 10, 10], wn: "Iron Longsword", k: "Crescent Slash", u: "Blade Storm", d: "Balanced blade. Fast combo, a flying crescent and orbiting swords.", p: "Riposte", pd: "A perfect parry launches an instant counter-slash at the attacker for triple damage." },
  { n: "Mage", w: "staff", ac: "#c58bff", s: [85, 120, 17, 5, 9.5], wn: "Oak Staff", k: "Frost Nova", u: "Meteor Fall", d: "Homing bolts aimed with the mouse. Freezes crowds, rains meteors.", p: "Blink", pd: "Your roll becomes a teleport that leaves a frost burst, freezing foes where you stood." },
  { n: "Assassin", w: "dagger", ac: "#a0a0c0", s: [90, 70, 15, 6, 11.5], wn: "Night Dagger", k: "Shadow Step", u: "Thousand Cuts", d: "Lightning stabs, high crits. Blinks behind foes.", p: "Backstab", pd: "Hits from behind always crit and deal 50% more." },
  { n: "Archer", w: "bow", ac: "#6fd88a", s: [95, 80, 15, 7, 10.5], wn: "Hunter Bow", k: "Arrow Fan", u: "Rain of Arrows", d: "Mouse-aimed arrows with aim assist. Hold to charge a piercing shot.", p: "Evasive Shot", pd: "Every roll looses three arrows toward your aim." },
  { n: "Berserker", w: "axe", ac: "#ff7a5c", s: [140, 40, 18, 6, 9.5], wn: "Rusted Greataxe", k: "Whirlwind", u: "Blood Fury", d: "Huge cleaves and a spinning whirlwind. Fury heals as it hits.", p: "Bloodlust", pd: "Deal up to 60% more damage as your HP drops. Every kill heals 6%." },
  { n: "Paladin", w: "mace", ac: "#ffd45c", s: [135, 70, 12, 14, 9], wn: "Blessed Mace", k: "Holy Light", u: "Divine Judgment", d: "Tough and steady. Heals with light, smites everything nearby.", p: "Holy Guard", pd: "Hold Parry to raise a shield that blocks 70% of frontal damage. Perfect parries heal 8%." },
  { n: "Dragon Knight", w: "spear", ac: "#ff9a4a", s: [125, 60, 15, 11, 10], wn: "Drake Lance", k: "Dragon Breath", u: "Wyrm Descent", d: "Long lance reach, fire breath and a leaping meteor strike.", p: "Dragon Leap", pd: "Jumps go higher and every landing bursts into a ring of fire." }
];
// Weapon movesets by type; the type comes from the equipped weapon (js/gear.js). No spam: every hit has a wind-up
// (wind), then a recovery (rec) with no new swing; a press in the last win seconds of recovery chains the next hit,
// an earlier press is dropped with a short lockout and breaks the combo, so mashing deals less than timed presses.
// Per hit: m damage x, step forward px, rng reach px, arc width (rad), kb knockback, stop hit-stop s, side swing
// direction, thrust (a straight line instead of an arc), stag (normal foes reel, bosses lose extra poise), act hit time.
// cm is the charged slash's damage x before CHG.mult; chg scales the last hit's shape for it (arc > 6.3 = all round).
const WPN = {
  sword: { win: .16, cm: 1.25, chg: { rng: 1.2, arc: 1.4 }, hits: [ // v2: a longer blade (reach 66/74 -> 88/98)
    { m: 1, wind: .05, rec: .22, step: 16, rng: 88, arc: 2.3, kb: 45, stop: .05, side: 1 },
    { m: 1.15, wind: .05, rec: .22, step: 18, rng: 88, arc: 2.3, kb: 50, stop: .05, side: -1 },
    { m: 2, wind: .08, rec: .4, step: 30, rng: 98, arc: 2.9, kb: 120, stop: .085, side: 1, fin: 1, shake: .1 }] },
  great: { win: .2, cm: 1.8, chg: { rng: 1.3, arc: 9 }, hits: [ // cm 2.4 -> 1.8 (11 Dec): with stamina off, charge-spam was 1.55x the light combo; now ~1.3x
    { m: 2, wind: .2, rec: .42, step: 22, rng: 84, arc: 2.9, kb: 170, stop: .11, side: 1, shake: .25, stag: .5, act: .2 },
    { m: 3.4, wind: .26, rec: .55, step: 34, rng: 92, arc: 3.5, kb: 240, stop: .14, side: -1, fin: 1, shake: .45, stag: 1.1, act: .22 }] },
  spear: { win: .17, cm: 1.5, chg: { rng: 1.2, arc: 1.8, step: 16 }, hits: [ // charged: a 360° spin sweep
    { m: 1.5, wind: .07, rec: .24, step: 22, rng: 112, arc: .5, kb: 70, stop: .05, thrust: 1 },
    { m: 2.1, wind: .11, rec: .42, step: 12, rng: 94, arc: 3.6, kb: 110, stop: .075, side: 1, fin: 1, shake: .12 }] },
  dagger: { win: .12, cm: 1.1, crit: .1, chg: { rng: 1.15, arc: 9, step: 40 }, hits: [
    { m: .7, wind: .03, rec: .13, step: 10, rng: 50, arc: 1.9, kb: 20, stop: .03, side: 1, act: .1 },
    { m: .7, wind: .03, rec: .13, step: 10, rng: 50, arc: 1.9, kb: 20, stop: .03, side: -1, act: .1 },
    { m: .7, wind: .03, rec: .13, step: 10, rng: 50, arc: 1.9, kb: 20, stop: .03, side: 1, act: .1 },
    { m: .7, wind: .03, rec: .13, step: 10, rng: 50, arc: 1.9, kb: 20, stop: .03, side: -1, act: .1 },
    { m: 1.3, wind: .05, rec: .32, step: 24, rng: 56, arc: 2.4, kb: 90, stop: .07, side: 1, fin: 1, shake: .08 }] }
};
const wtype = () => gear.weapon().type, wacc = () => gear.weapon().accent, wid = () => gear.weapon().id;
// Melee timing shared by all melee weapons: lock is the lockout added by a too-early press, grace the time after
// recovery in which a press still chains the combo.
const MEL = { lock: .15, grace: .1 };
// Without stamina (11 Dec) nothing paid for a parry: a parry window (.2 s every .42 s) that catches nothing now locks the
// parry for PARRY_WHIFF s more, so mashing parry covers ~30% of the time instead of ~48%. A landed parry resets it at once.
const PARRY_WHIFF = .45;
// Plunge (attack in the air): needs height plunge.z (no instant plunge off a tiny hop), lands with rec s of recovery; the
// Dragonfang dive (Dragoon) at most every dive s, a plain plunge in between.
const PLUNGE = { z: 24, rec: .45, dive: 1.5 };
// Hold to charge (melee): charging shows after start s of holding; half and full are the hold times for each level.
// mult is the damage of the charged slash against cm; counter is the charged parry's damage for each level.
const CHG = { start: .2, half: .6, full: 1.2, mult: [1, 1.8, 3], wind: .07, kb: [0, 170, 240], stop: [0, .1, .15], counter: [0, 2.2, 3.5], heal: [0, 0, 0] };
// Chain dash (Hyper Light Drifter): a short, very fast dash with brief i-frames (shorter than the dash). A press
// inside win (s after the last dash started) chains the next dash, up to max in a row; inside perf it is a perfect
// chain (sparkle, longer i-frames). A press before the window is mistimed: the chain ends and the dash rests miss s.
// A fresh dash needs rest s after the last one; a full chain rests cd s.
// Dash charges (Seiya, 11 Dec): max dashes per charge; the charge refills cd s after the last dash.
const DASH = { t: .14, sp: 1450, ifr: .11, win: [.13, .23], perf: [.16, .21], max: 2, rest: .2, cd: .5, miss: .35 };
// v2 pace (COMBAT, 10 Dec): faster than v1. move: run speed px/s (v1 175); atk: every wind-up and recovery x (lower is
// faster). bossPace: the matching speed-up for bosses, for js/bosses.js to read (BOSSES stream). mods: functions(st)
// other streams push to change stats() (js/rpg.js: levels, stat points, skill tree), e.g. st => { st.msta += 10 }.
const COMBAT = { move: 250, atk: .85, bossPace: 1.15, mods: [] };
// Stamina (Dark Souls, tuned faster; numbers from vault References/V2-Research/06-RPG-Numbers.md section 4). Dashes,
// jumps, parries and heavy (charged) releases spend it; light swings are free but pause the refill. It refills at regen
// per s after delay s without spending (holding a charge counts as spending). Any action needs stamina > 0 and may push
// it down to floor. At 0 or below the hero is winded: no dash, no charging, refill only after windDelay s, and hits
// taken deal x winded.dmg and stagger winded.stun s. Heavy costs by weapon type, plus full for a full charge. Refunds:
// a perfect chain dash or a dash through a hit (perfect dodge) gives refund back, a parry that lands gives parryHit.
// Spamming dash: the 4th dash goes below 0 and leaves the hero winded about 1.2 s. The Wanderer's Sword parry gives more.
// on: false = stamina off (Seiya, 11 Dec): no bar, nothing costs stamina, never winded.
const STA = { on: false, max: 100, regen: 60, delay: .45, windDelay: 1, floor: -30, dash: 28, jump: 8, parry: 10, heavy: { dagger: 15, sword: 22, spear: 22, great: 30 }, full: 10,
  refund: 14, parryHit: 20, riposte: 15, winded: { dmg: 1.25, stun: .35 } };
// Sprite scale: world px per hero art pixel. v1 art is 2; the v2 art (ART-HERO) is 1. A hero.json with "wpp" overrides it,
// so the new atlas switches the scale by itself. Weapon and effect sheets carry their own px (js/fx.js).
const HERO_PX = 2;
const heroPx = () => HERO.j && HERO.j.wpp || HERO_PX; // "wpp": world px per art px, the key the boss atlases use too
// Effects from js/fx.js (weapon-fx) when it is loaded; drawCharge keeps its own glow when it is not.
const fxOn = () => typeof (window.FX || FX).play === "function";
const fxPlay = (n, x, y, o) => { if (fxOn()) (window.FX || FX).play(n, x, y, o) };
const skFx = (x, y, sc, o) => fxPlay("sk-" + wid(), x, y, Object.assign({ scale: sc || 2 }, o)); // the weapon skill's effect (E)
const skAim = a => ({ ang: a, flip: Math.cos(a) < 0 }); // a launch from the hand, kept upright
const trFx = (x, y, sc, o) => fxPlay("tr-" + wid(), x, y, Object.assign({ scale: sc || 2 }, o)); // the weapon trait's own effect (assets/fx/v2-tr-*.png)
// Reduced effects: OPT.lowFx (Settings checkbox in js/ui.js) trims particles, slow-mo, zoom punches and camera kicks.
const lowFx = () => typeof OPT !== "undefined" && !!OPT.lowFx;
// Impact frame on a big hit (charged slash or ultimate on a boss): a short freeze, one dark frame and a radial burst of
// speed lines (js/fx.js). At most every .25 s; reduced effects drop the dark frame and halve the lines.
function impactFrame(x, y, col) {
  if (T < (P.impT || 0)) return; P.impT = T + .25; hitstop(.06);
  if (FX.impact) FX.impact(x, y, col, lowFx()); ring(x, y, 10, 120, "#ffffff", .25, 5); sparks(x, y, lowFx() ? 6 : 18, ["#ffffff", col], 520);
}
// Directional camera kick along a: the camera follow eases it back (off with screen shake or reduced effects).
function kick(a, s) { if (lowFx() || (typeof OPT !== "undefined" && !OPT.shake)) return; CAM.x += Math.cos(a) * s; CAM.y += Math.sin(a) * s }
const me = { name: "Hero", ci: 0, gold: 0, hp: 100, mp: 50, ult: 0, items: { hp: 2, mp: 1, elixir: 0 }, up: { wpn: 0, arm: 0, boots: 0, ring: 0, heart: 0 }, eq: Object.assign({}, GEAR.DEFAULT_EQ), inv: { mats: {}, items: {} }, seen: {}, pity: {}, bosses: {}, bossT: {}, chests: [], kills: 0, playT: 0, title: "Wanderer", quest: null };
// No levels, XP or stat points: base HP is 100 and everything else comes from gear (js/gear.js) plus skill.
// g is the raw gear.stats(); dashT is the dash cooldown after a full chain (the HUD's dash bar).
function stats() {
  const g = gear.stats(), m = g.mod, fury = P.fury > 0;
  const st = {
    mhp: 100 + g.hp, mmp: 50, atk: g.dmg * m.atk * (fury ? 1.6 : 1), def: g.def, mel: 1, mag: 1, dashT: DASH.cd * m.dashCd,
    spd: m.spd * (fury ? 1.3 : 1), crit: .1 + (WPN[g.type].crit || 0) + m.crit + (g.wcrit || 0), msta: STA.max, staRegen: 1, dashCost: wid() === "wanderer-daggers" ? .65 : 1, g
  };
  for (const f of COMBAT.mods) try { f(st) } catch (e) { } // other streams' stat changes
  return st;
}
// Stamina from stats(): js/rpg.js wraps stats() and may add stamK (max x), stamRegenK (refill x), dashCostK (dash cost x).
const staMax = st => st.msta * (st.stamK || 1);
function staSpend(n) {
  if (!STA.on) return;
  P.sta = Math.max(STA.floor, P.sta - n); P.staAt = T;
  if (!lowFx() && n > 0) for (let i = 0; i < 3; i++) part({ x: P.x - 22 + 44 * clamp(P.sta / (P.staMax || STA.max), 0, 1) + rand(-3, 3), y: P.y + 18, vx: rand(-20, 20), vy: -rand(20, 50), life: .4, size: 3, col: "#b8a890" }); // the spent part puffs off the bar
  if (P.sta <= 0) { if (!P.staOut) { P.staOut = 1; popText(P.x, P.y - 78, "WINDED", "#ffb070"); snd("hurt", { rate: 1.6, vol: .35 }); burst(P.x, P.y - 40, 8, ["#c8b8a0", "#8a8494"], 90, .5, 3, -30) } }
}
// A refused action (no stamina): the bar shakes red and a dry click plays, at most every .25 s.
function staDeny() { if (T - P.staDeny < .25) return; P.staDeny = T; snd("error", { vol: .35, rate: 1.4 }); burst(P.x, P.y - 4, 4, ["#8a8494", "#5a5466"], 50, .3, 3) }
function updSta(dt, st) {
  const mx = staMax(st); if (!STA.on) { P.sta = P.staMax = mx; P.staOut = 0; return }
  if (P.chgOn && !P.staOut || P.windT > 0 || P.atkT > 0) P.staAt = T; // holding a charge or swinging keeps it from refilling
  if (T - P.staAt > (P.staOut ? STA.windDelay : STA.delay)) P.sta = Math.min(mx, P.sta + STA.regen * st.staRegen * (st.stamRegenK || 1) * dt);
  if (P.staOut && P.sta > 0) P.staOut = 0;
  P.sta = Math.min(P.sta, mx); P.staMax = mx; // P.sta / P.staMax / P.staOut: the HUD's stamina bar (js/ui.js may draw its own)
}
// Perfect dodge: dashing through a hit (the dash's i-frames took it). Once per dash: stamina back, a little ultimate, a
// flash. Stormhorn Daggers (Flicker): blink behind the attacker and charge the next hit.
function perfectDodge(src) {
  if (P.dodgeAt === P.dashAt) return; P.dodgeAt = P.dashAt;
  P.sta = Math.min(P.staMax || STA.max, P.sta + STA.refund); if (P.sta > 0) P.staOut = 0; me.ult = Math.min(100, me.ult + 6);
  if (P.dashN > 0) { P.dashN--; P.dashCd = Math.min(P.dashCd, DASH.t + DASH.rest) } // dashes are charges now (stamina off): a perfect dodge gives one back
  popText(P.x, P.y - 80, "DODGE", "#cfe6ff"); ring(P.x, P.y - 26, 6, 44, "#cfe6ff", .25, 3); snd("dash-perfect", { rate: 1.25, vol: .5 }); if (!lowFx()) slowmo(.12, .5);
  if (wid() === "stormhorn-daggers" && src && src.x !== undefined) {
    const a = Math.atan2(src.y - P.y, src.x - P.x), r = (src.r || 16) + 34, nx = src.x + Math.cos(a) * r, ny = src.y + Math.sin(a) * r;
    if (sameGround(P.x, P.y, nx, ny) && !boxHits(nx, ny, P.hw, P.hh, false, 0)) { smoke(P.x, P.y - 20, "#3b3150", .4); bolt(P.x, P.y - 30, nx, ny - 30, "#9fe3ff"); P.x = nx; P.y = ny; P.aim = a + Math.PI; P.dash = 0 }
    P.flick = T + 1.5; P.iframes = Math.max(P.iframes, .2); trFx(P.x, P.y - 28, 2); glow(P.x, P.y - 28, 40, "rgba(160,220,255,.8)", .2);
  }
}
// Old progression hooks kept as harmless no-ops, so any caller still loads.
function gainXp() { } function levelUp() { }
const P = { x: SPAWN.x, y: SPAWN.y, z: 0, vz: 0, hw: 10, hh: 8, vx: 0, vy: 0, aim: Math.PI / 2, dir: 0, mv: false, walkT: 0, iframes: 0, dash: 0, dashV: [0, 1], charges: 3, chargeT: 0, dashN: 0, dashCd: 0, hit: null, atkCd: 0, atkT: 0, combo: 0, comboT: 0, hitSet: null, parryT: 0, parryCd: 0, skillCd: 0, fireCd: 0, fireCh: -1, bowCh: -1, windT: 0, queued: 0, mash: 0, held: 0, chg: 0, chgT: 0, chgOn: false, rel: 0, swingLv: 0, chgLv: 0, buf: {}, sq: 0, hop: false, plunge: false, fury: 0, storm: 0, spin: 0, breath: 0, cuts: null, counter: 0, regen: 0, dead: false, lastHit: 0, zone: "", sta: STA.max, staAt: -9, staOut: 0, staDeny: -9, spCd: {} };
const PROJ = [], HAZ = [], LOOT = [], GHOST = [];

/* ---------- Damage ---------- */
// Boss movesets v2 (vault Design/Boss-Movesets-v2.md, section 2), first made for the Cinder Golem; since game v2 the rule
// for every boss fight: a jump clears only attacks marked low, a swing parries only white projectiles, 0.45 s of
// i-frames after a hit, heavy hits (28 % of max HP or more) stagger the hero 0.15 s, and a full dash chain takes 0.8 s
// to refill. Dash i-frames last 0.11 s of the 0.14 s dash: dodging is timing, and stamina stops dash spam.
const bossV2 = () => typeof activeBoss !== "undefined" && !!activeBoss && activeBoss.state === "fight";
function hurtPlayer(raw, src, kind) {
  if (P.dead || P.cuts) return false;
  if (P.iframes > 0) { if (P.dash > 0 && src && T - (P.dashAt ?? -9) < DASH.ifr + .08) perfectDodge(src); return false } // dashed through it
  const v2 = bossV2();
  if (kind !== "area" && P.z > 14 && kind !== "air" && !(src && src.noJump) && !(v2 && !(src && src.low))) return false; // boss shots and hazards set noJump: only rolling dodges them
  const sx = src ? src.x : P.x, sy = src ? src.y : P.y;
  // Parry: dedicated window from any side, or a slash whose arc faces the attack.
  if (kind !== "area" && kind !== "unparryable") {
    const ang = Math.atan2(sy - P.y, sx - P.x);
    if (P.parryT > 0) { doParry(src, P.parryT > .1); return "parry" }
    if (P.atkT > 0 && P.hit && !(v2 && kind !== "proj") && Math.abs(angDiff(ang, P.aim)) < clamp(P.hit.arc, 1.2, 3.6) / 2 + .3) { doParry(src, false); return "parry" }
  }
  let guard = 1; // Paladin Holy Guard: a held shield soaks frontal hits
  if (me.ci === 5 && (act("parry") || MOUSE.r) && Math.abs(angDiff(Math.atan2(sy - P.y, sx - P.x), P.aim)) < 1.3) { guard = .3; sparks(P.x + Math.cos(P.aim) * 20, P.y - 30 + Math.sin(P.aim) * 20, 8, ["#fff7c0", "#ffd45c"], 260); snd("parry", { rate: .7, vol: .6 }) }
  const hyper = wid() === "wanderer-hammer" && (P.windT > 0 || P.atkT > 0); // Unyielding: hyper armour mid-swing
  if (hyper) { guard *= .65; trFx(P.x, P.y - 14, 2); popText(P.x, P.y - 96, "UNYIELDING", "#e8d8b8") }
  const winded = P.staOut || P.sta <= 0; if (winded) guard *= STA.winded.dmg; // hit while winded: more damage and a stagger
  const st = stats(), d = Math.max(1, Math.round(raw * guard * 50 / (50 + st.def)));
  me.hp -= d; P.iframes = v2 ? .45 : .6; P.lastHit = T;
  if (winded && !hyper && !P.pin) { P.stunT = STA.winded.stun; P.pin = dt => (P.stunT -= dt) > 0 || (P.pin = null, false) }
  else if (v2 && !hyper && d >= st.mhp * .28 && !P.pin) { P.stunT = .15; P.pin = dt => (P.stunT -= dt) > 0 || (P.pin = null, false) } // heavy hit: a short stagger
  if (!hyper) heroPose("hurt", .25); flash(.25, "#ff4d6a"); // no shake or hit-stop when the hero is hit (V2-Research 03 Feel Checklist D)
  const a = Math.atan2(P.y - sy, P.x - sx); if (src && !hyper) moveEnt(P, Math.cos(a) * 26, Math.sin(a) * 26);
  popText(P.x, P.y - 70, "-" + d, "#ff7a8a"); burst(P.x, P.y - 30, 10, ["#ff6a7a", "#ffffff"], 160, .4, 4); snd("hurt");
  if (me.hp <= 0) playerDie();
  return true;
}
function doParry(src, perfect) {
  P.parryT = 0; P.parryOpen = 0; P.parryCd = .05; P.dashCd = 0; P.dashN = 0; P.iframes = Math.max(P.iframes, .35); P.counter = 1.2;
  if (wid() === "wanderer-sword") me.ult = Math.min(100, me.ult + 8); // Riposte
  P.sta = Math.min(P.staMax || STA.max, P.sta + STA.parryHit + (wid() === "wanderer-sword" ? STA.riposte : 0)); if (P.sta > 0) P.staOut = 0; // a parry that lands pays back (Riposte: more)
  me.ult = Math.min(100, me.ult + (perfect ? 18 : 12));
  const x = src ? (src.x + P.x) / 2 : P.x, y = src ? (src.y + P.y) / 2 - 28 : P.y - 30;
  hitstop(perfect ? .16 : .1); slowmo(perfect ? .45 : .25, .3); flash(perfect ? .45 : .25, "#fff6d8"); shake(.4); FX.zoom = perfect ? .08 : .05;
  fxPlay("parry-flash", x, y, { scale: perfect ? 2.5 : 2 });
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
  const a = Math.atan2(e.y - P.y, e.x - P.x), d = Math.max(0, dist(P.x, P.y, e.x, e.y) - (e.r || 16) - 24), col = wacc();
  for (let i = 0; i < 5; i++) GHOST.push({ x: P.x + Math.cos(a) * d * i / 5, y: P.y + Math.sin(a) * d * i / 5, z: P.z, dir: P.dir, f: P.lastF, t: .25 });
  moveEnt(P, Math.cos(a) * d, Math.sin(a) * d); P.aim = a; P.swingAt = T;
  e.stagger = Math.max(e.stagger || 0, 1.6 + .6 * lv); if (!e.boss) { e.st = "rec"; e.t = e.stagger }
  snd("charge-release"); snd("hit-heavy");
  setTimeout(() => { if (e.dead) return; const y = e.y - (e.h || 40) / 2; slashFx(e.x, y, a, 100, 3.8, "#ffffff", .35, 20); slashFx(e.x, y, a + 1.2, 90, 3, col, .35, 14); ring(e.x, y, 6, 90 + 30 * lv, "#ffe27a", .35, 5); fxPlay("charge-full", e.x, y, { ang: a, flip: Math.cos(a) < 0, scale: 1 }); if (wid() === "wanderer-sword") trFx(e.x, y, 2);
    dealDmg(e, CHG.counter[lv] * (perfect ? me.ci === 0 ? 1.8 : 1.3 : 1) * (wid() === "wanderer-sword" ? 1.5 : 1), { kb: 200, ang: a, stop: .14, noCounter: 1 }); popText(e.x, e.y - (e.h || 40) - 30, lv > 1 ? "CHARGED COUNTER!" : "COUNTER!", "#ffe27a", true) }, 60);
}
function riposte(e) {
  const a = Math.atan2(e.y - P.y, e.x - P.x), d = Math.max(0, dist(P.x, P.y, e.x, e.y) - (e.r || 16) - 24);
  for (let i = 0; i < 5; i++) GHOST.push({ x: P.x + Math.cos(a) * d * i / 5, y: P.y + Math.sin(a) * d * i / 5, z: P.z, dir: P.dir, f: P.lastF, t: .25 });
  moveEnt(P, Math.cos(a) * d, Math.sin(a) * d); P.aim = a;
  setTimeout(() => { if (e.dead) return; slashFx(e.x, e.y - (e.h || 40) / 2, a, 90, 3.4, "#ffffff", .3, 18); slashFx(e.x, e.y - (e.h || 40) / 2, a + 1.2, 80, 2.6, wacc(), .3, 12); dealDmg(e, 3 * (wid() === "wanderer-sword" ? 1.5 : 1), { kb: 120, ang: a, stop: .1, noCounter: 1 }); popText(e.x, e.y - (e.h || 40) - 30, "RIPOSTE!", "#cfe6ff", true) }, 60);
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return d };
function playerDie() {
  P.dead = true; P.deadAt = T; me.hp = 0; P.held = P.chg = P.chgT = P.rel = 0; P.chgOn = false; chargeHum(-1); snd("player-death"); slowmo(1, .25); flash(.6, "#000"); burst(P.x, P.y - 30, 40, ["#ffffff", "#4a7fd0", "#c58bff"], 260, 1.2, 6);
  setTimeout(() => { if (window.UI) UI.death() }, 1300);
}
function respawn() {
  P.dead = false; P.pose = null; const st = stats(); me.hp = st.mhp; me.mp = st.mmp; P.x = SPAWN.x; P.y = SPAWN.y; P.iframes = 2; P.z = 0;
  P.dashN = 0; P.dashCd = 0; P.chg = P.held = P.rel = 0; P.sta = staMax(st); P.staOut = 0; // death costs nothing (no gold loss): back at the plaza
  if (window.resetFoes) resetFoes(); CAM.x = P.x; CAM.y = P.y;
}
// Damage an enemy or boss from the player. Returns damage dealt.
function dealDmg(e, mult, o = {}) {
  if (!e || e.dead || e.inv) return 0;
  const w = wid(), melee = !!o.melee; o.tags = o.tags || (melee ? gear.weapon().tags : P.spellTags || []); o.wpn = w; // weapon tags on swings only; spells pass their element if (w === "lockbreaker" && melee) o.breach = 1; // v2: bosses read the weapon's tags in dmgMul(o) / immune(o); o.breach: Lockbreaker breaks shields
  if (e.immune && e.immune(o)) return 0; // boss hooks in js/bosses.js: shields, the Scarab King while his Queen lives
  if (melee && w === "keyblade" && (e.keyN = (e.keyT > T ? e.keyN || 0 : 0) + 1, e.keyT = T + 4, e.keyN) >= 5) { e.keyN = 0; o.unlock = 1; popText(e.x, e.y - (e.h || 40) - 40, "UNLOCK!", "#ffd45c", true); trFx(e.x, e.y - (e.h || 40) / 2, 2); ring(e.x, e.y - (e.h || 40) / 2, 6, 60, "#ffd45c", .3, 4); snd("level-up", { rate: 2, vol: .4 }) } // Unlock: every 5th hit
  const st = stats(), back = me.ci === 2 && !e.boss && Math.sign(P.x - e.x) === -Math.sign(e.face || 1); // Assassin: Backstab
  let crit = back || Math.random() < st.crit + (o.critBonus || 0) || P.counter > 0 && !o.noCounter;
  if (back) mult *= 1.5;
  if (o.unlock) crit = true;
  if (melee && T < (P.lightUntil || 0)) { crit = true; P.lightUntil = 0; trFx(e.x, e.y - (e.h || 40) / 2, 2, { ang: P.aim, flip: Math.cos(P.aim) < 0 }) } // Light Step
  if (melee && T < (P.flick || 0)) { crit = true; mult *= 1.5; P.flick = 0; bolt(P.x, P.y - 30, e.x, e.y - (e.h || 40) / 2, "#9fe3ff"); inflict(e, "stun", .6) } // Flicker's charged hit
  if (me.ci === 4) mult *= 1 + .6 * (1 - Math.max(0, me.hp) / st.mhp); // Berserker: Bloodlust
  let dm = e.dmgMul ? e.dmgMul(o) : 1;
  if (dm < 1 && melee && (w === "cinder-hammer" || o.unlock)) { dm = 1; if (T - (e.shatT || 0) > .4) { e.shatT = T; if (w === "cinder-hammer") trFx(e.x, e.y - (e.h || 40) / 2, 2); popText(e.x, e.y - (e.h || 40) - 20, "ARMOUR BROKEN", "#ffb070") } } // Shatter / Unlock ignore armour
  let k = (crit ? 1.8 : 1) * dm * vulnK(e); // bonus factor: crit, counter, stagger, boss weak points (dmgMul), statuses (vulnK)
  if (melee && gear.has("anti-air") && (e.fly || e.air || (e.z || 0) > 8)) k *= w === "dragonfang-spear" ? 1.4 : 1.25; // reach vs flyers
  if (P.counter > 0 && !o.noCounter) { P.counter = 0; k *= 1.5 }
  if (e.stagger > 0) k *= 1.5;
  if (e.boss) k = Math.min(k, 3); // stacked bonuses reached ~8x on a cracked Golem: cap at x3, still multiplicative below it
  const d = Math.max(1, Math.round(st.atk * mult * ((o.mag ?? P.casting) ? st.mag : st.mel) * rand(.9, 1.1) * k)); // dmgMul: boss armour (Golem), stuck or cracked bosses take more
  const heavy = crit || (o.stop ?? 0) >= .08;
  e.hp -= d; e.flash = heavy ? .16 : .12; me.ult = Math.min(100, me.ult + (o.ultGain ?? 2.5));
  if (e.boss && window.NET) NET.dmg(e, d); // multiplayer: the other players in this fight take it off their copy too
  if (P.fury > 0) me.hp = Math.min(stats().mhp, me.hp + d * .1);
  if (melee && w === "wraith-scythe") { me.hp = Math.min(st.mhp, me.hp + d * .08); if (e.hp <= 0) { me.mp = Math.min(st.mmp, me.mp + 10); popText(P.x, P.y - 80, "+10 MP", "#9fc3ff"); trFx(P.x, P.y - 28, 2) } } // Soul Harvest
  if (crit && melee && w === "sun-daggers" && inflict(e, "dazzle", e.boss ? 2 : 1.2)) { glow(e.x, e.y - (e.h || 40) / 2, 40, "rgba(255,240,170,.9)", .2); trFx(e.x, e.y - (e.h || 40) / 2, 2) } // Dazzle
  const kb = o.kb ?? 60, a = o.ang ?? Math.atan2(e.y - P.y, e.x - P.x);
  if (!e.boss) { e.kx = Math.cos(a) * kb * 6; e.ky = Math.sin(a) * kb * 6 }
  // Damage number: pops in big and settles (grow < 0); crits bigger, gold, and flung higher.
  part({ x: e.x + rand(-10, 10), y: e.y - (e.h || 50) - 10, vx: rand(-30, 30), vy: crit ? -150 : heavy ? -120 : -95, life: crit ? 1.1 : .8, size: crit ? 32 : heavy ? 24 : 18, grow: crit ? -14 : -8, col: crit ? "#ffd86b" : heavy ? "#ffe2c0" : "#ffffff", kind: "txt", s: (crit ? "✦" : "") + d, g: 180 });
  const ey = e.y - (e.h || 40) / 2, cols = o.cols || ["#ffffff", "#ffe9a8", wacc()];
  sparks(e.x, ey, lowFx() ? 4 : crit ? 14 : heavy ? 10 : 7, cols, 380, a, .9);
  // Shards in the weapon's element colour and the foe's own colour, thrown along the hit and falling.
  if (!lowFx()) for (let i = 0, n = crit ? 9 : heavy ? 7 : 4; i < n; i++) { const b = a + rand(-.7, .7), v = rand(120, 300); part({ x: e.x, y: ey, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 120, g: 760, drag: 2, life: rand(.35, .6), size: pick([2, 4]), col: i % 2 ? cols[2] : e.col || cols[1] }) }
  if (!FX.hit(e, a, crit, o)) ring(e.x, e.y - (e.h || 40) / 2, 4, crit ? 46 : 28, "#ffffff", .14, crit ? 4 : 3); // impact pop (js/fx.js sheet)
  if (o.stop !== 0) { const hs = o.stop ?? (crit ? .07 : .045); hitstop(FX.freeze(hs)); if (hs >= .08) { shake(.06 + hs * 2); kick(a, 2 + hs * 60) } } // camera moves only on heavy hits (V2-Research 03 D)
  if (e.boss && ((P.hit && P.hit.chg && T - P.swingAt < .3 && !(o.mag ?? P.casting)) || T < (P.ultUntil || 0))) impactFrame(e.x, e.y - (e.h || 40) / 2, wacc());
  if (e.boss && e.hp <= 0 && !lowFx()) { slowmo(.6, .25); FX.zoom = Math.max(FX.zoom, .16); flash(.4, "#ffffff"); hitstop(.16) } // boss kill punch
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
  { const w = gear.weapon(), c = CLS[me.ci]; c.k = w.skill.n; c.u = w.ult.n } // HUD labels follow the weapon's skill and ultimate
  FX.flashMax = lowFx() ? .12 : .3; // full-screen flash peak (photosensitivity): never a white-out, faint with reduced effects
  if (lowFx()) { FX.zoom = Math.min(FX.zoom, .03); FX.slow = Math.min(FX.slow, .1) } // reduced effects: no long slow-mo or zoom punch from anyone
  if (P.dead) return;
  const st = stats(), c = CLS[me.ci], wp = WPN[st.g.type];
  for (const k of ["iframes", "dash", "dashCd", "atkCd", "atkT", "comboT", "parryT", "parryCd", "skillCd", "fireCd", "fury", "storm", "spin", "breath", "counter"]) P[k] -= dt;
  for (const k in P.buf) if ((P.buf[k] -= dt) <= 0) delete P.buf[k];
  updSta(dt, st); updStatus(dt); // before the pin: stamina refills and statuses tick while held or staggered
  if (P.parryOpen && P.parryT <= 0) { P.parryOpen = 0; P.parryCd = Math.max(P.parryCd, PARRY_WHIFF) } // a parry that caught nothing: longer lockout, so mashing it is not a shield
  if (P.pin && P.pin(dt)) { chargeHum(-1); return } // held by a boss (grab, swallow, frozen): js/bosses.js runs it
  { const max = DASH.max + st.g.mod.dashes; if (P.dashN && T - (P.dashAt ?? -9) > DASH.t + st.dashT) P.dashN = 0; P.charges = Math.max(0, max - P.dashN); P.chargeT = clamp(T - (P.dashAt ?? -9) - DASH.t, 0, st.dashT) } // a charge holds max dashes and refills dashT s after the last one // HUD dash pips (js/ui.js)
  me.mp = Math.min(st.mmp, me.mp + (4 + st.mmp * .02) * dt);
  if (T - P.lastHit > 5) me.hp = Math.min(st.mhp, me.hp + st.mhp * .012 * st.g.mod.regen * dt);
  P.aim = aimInput();
  if (actTap("attack") || MOUSE.lp) P.buf.atk = .18;
  if (actTap("parry") || MOUSE.rp) P.buf.parry = .12;
  const dashTap = actTap("dash");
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
  const sp = COMBAT.move * st.spd * slow * (P.mud || 1), k = 1 - Math.exp(-(P.z > 0 ? 9 : 18) * (P.ice ? .12 : 1) * dt); // mud: icy water slows, ice: slippery floor (set by bosses each frame)
  if (dashTap) dashPress(ix, iy, st);
  if (P.buf.dash && P.dashCd <= 0 && P.dash <= 0 && !P.cuts && P.dashN < DASH.max + st.g.mod.dashes) { delete P.buf.dash; doDash(ix, iy, st, 0) }
  if (P.dash > 0 && P.phantom) for (const e of allFoes()) if (!e.dead && !P.phantom.has(e) && dist(P.x, P.y, e.x, e.y) < (e.r || 16) + 22) { P.phantom.add(e); dealDmg(e, .8, { kb: 0, stop: .03, ang: Math.atan2(P.dashV[1], P.dashV[0]) }); slashFx(e.x, e.y - (e.h || 40) / 2, Math.atan2(P.dashV[1], P.dashV[0]), 40, 1.2, "#ffffff", .15, 6) }
  if (P.dash > 0) { const u = 1 - P.dash / DASH.t; const s = DASH.sp * (1 - u * .8); P.vx = P.dashV[0] * s; P.vy = P.dashV[1] * s; GHOST.push({ x: P.x, y: P.y, z: P.z, dir: P.dir, f: P.lastF, t: P.dashN >= 2 ? .36 : .24, col: P.dashPerf === P.dashAt ? "#ffffff" : P.dashN >= 2 ? (P.dashN > 2 ? "#ff5a6e" : "#ff9aa8") : wacc() }) } // chain dashes 2 and 3 leave a longer crimson trail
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
  if (P.buf.jump && P.z === 0 && !P.hop && P.sta > 0) { delete P.buf.jump; staSpend(STA.jump); P.vz = me.ci === 6 ? 470 : 340; P.z = .1; P.jumpAt = T; P.sq = -.18; snd("jump"); burst(P.x, P.y, 6, dustCols(), 80, .3, 4) }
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
  if (P.dashEnd !== undefined) P.dashEnd -= dt;
  if (P.buf.parry && P.parryCd <= 0 && !P.cuts && P.sta > 0) { delete P.buf.parry; staSpend(STA.parry); P.parryT = .2 + st.g.mod.parry; P.parryCd = .42; P.parryOpen = 1; snd("swing", { rate: 1.5, vol: .5 }); ring(P.x, P.y - 28, 30, 18, "rgba(255,246,216,.9)", .18, 3) }
  // Attacks
  meleeInput(dt, st, wp);
  if (P.atkT > 0) meleeHits(st, wp);
  // Fireball: hold R to grow it, release to throw.
  if (act("fire") && P.fireCd <= 0 && P.fireCh < 0 && me.mp >= 12) { P.fireCh = 0; snd("magic-cast", { vol: .6 }) }
  if (P.fireCh >= 0) {
    P.fireCh = Math.min(1, P.fireCh + dt);
    const hx = P.x + Math.cos(P.aim) * 24, hy = P.y - 30 + Math.sin(P.aim) * 24, a = Math.random() * 6.283, r = 40 * (1 - P.fireCh) + 10;
    part({ x: hx + Math.cos(a) * r, y: hy + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, life: .25, size: 4, col: pick(["#ffd27a", "#ff8a3a", "#fff2c0"]), add: 1 });
    if (!act("fire")) { castFireball(P.fireCh); P.fireCh = -1; P.fireCd = .45 }
  }
  if (P.buf.skill && P.skillCd <= 0 && !P.cuts) { delete P.buf.skill; if (me.mp >= gear.skill().mp) { me.mp -= gear.skill().mp; useSkill(st) } else { popText(P.x, P.y - 70, "Not enough MP", "#9fc3ff"); snd("error") } }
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
    const dragoon = wid() === "dragonfang-spear" && T - (P.diveAt ?? -9) > PLUNGE.dive; if (dragoon) P.diveAt = T; // Dragoon: the plunge is a diving strike
    if (dragoon) { ring(P.x, P.y, 8, 140, "#ff9a4a", .45, 6); burst(P.x, P.y - 6, 24, FIRE, 300, .5, 6, -60); trFx(P.x, P.y - 10, 4); snd("fireball-explode", { vol: .6 }); FX.zoom = Math.max(FX.zoom, lowFx() ? 0 : .05) }
    for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < (dragoon ? 130 : 100) + (e.r || 16)) { dealDmg(e, dragoon ? 3.5 : 2, { kb: 120, stop: dragoon ? .08 : 0, melee: 1 }); if (dragoon) inflict(e, "burn", 3) }
    P.atkCd = PLUNGE.rec;
  }
}
// A dash press: chains inside the window (perfect in its middle), is dropped with a rest when too early, or starts a
// fresh dash (buffered briefly if the dash is still resting).
function dashPress(ix, iy, st) {
  if (P.cuts || P.dead) return;
  const m = st.g.mod, max = DASH.max + m.dashes, age = T - (P.dashAt ?? -9);
  if (P.dashN > 0 && P.dashN < max && age >= DASH.win[0] && age <= DASH.win[1] + m.perfect) return doDash(ix, iy, st, age >= DASH.perf[0] - m.perfect / 2 && age <= DASH.perf[1] + m.perfect / 2 ? 2 : 1);
  if (P.dashN >= max) return; // the charge is spent: wait for it to refill
  if (P.dashCd <= 0) return doDash(ix, iy, st, 0);
  P.buf.dash = .1;
}
// chain: 0 fresh dash, 1 chained, 2 perfect chain. Cancels a swing's wind-up and recovery; a stored charge survives.
function doDash(ix, iy, st, chain) {
  const m = st.g.mod, max = DASH.max + m.dashes;
  if (P.staOut || P.sta <= 0) { delete P.buf.dash; return staDeny() } // no stamina: no dash
  staSpend(STA.dash * st.dashCost * (st.dashCostK || 1)); if (chain === 2) P.sta = Math.min(P.staMax || STA.max, P.sta + STA.refund); // a perfect chain refunds half
  if (wid() === "wanderer-daggers") P.lightUntil = T + DASH.t + .3; // Light Step: the next hit right after crits
  P.dashN = (P.dashN || 0) + 1; P.dashAt = T; P.dashMiss = 0; delete P.buf.dash;
  P.dash = DASH.t; P.iframes = Math.max(P.iframes, DASH.ifr + (chain === 2 ? .06 : 0));
  P.dashCd = DASH.t + (P.dashN >= max ? DASH.cd : DASH.rest) * m.dashCd; // the last dash of a charge waits for the refill
  P.atkCd = Math.min(P.atkCd, .05); P.windT = 0; P.queued = 0; P.mash = 0; P.comboT = 0;
  let dx = ix, dy = iy; if (!dx && !dy) { dx = Math.cos(P.aim); dy = Math.sin(P.aim) } const l = Math.hypot(dx, dy); P.dashV = [dx / l, dy / l];
  P.dashEnd = DASH.t + .14; P.rollAt = T; P.sq = .15;
  P.phantom = T - (P.swingAt ?? -9) < .25 ? new Set() : null; // swing then dash: a phantom strike cuts through foes on the dash path
  burst(P.x, P.y - 4, 8, dustCols(), 140, .3, 4); ring(P.x, P.y, 4, 26, "rgba(255,255,255,.6)", .2, 3);
  if (chain === 2) {
    P.dashPerf = T; snd("dash-perfect"); flash(.06, "#fff6d8"); glow(P.x, P.y - 26, 46, "rgba(255,250,230,.8)", .18);
    sparks(P.x, P.y - 26, 14, ["#ffffff", "#fff6d8", wacc()], 340); fxPlay("dash-perfect", P.x, P.y - 26, { scale: 2 });
  } else snd(chain ? "dash-chain" : "dash", chain ? { rate: 1 + .08 * P.dashN } : undefined);
  if (chain) fxPlay("dash-trail", P.x - P.dashV[0] * 24, P.y - 26 - P.dashV[1] * 24, { ang: Math.atan2(P.dashV[1], P.dashV[0]), scale: 2 });
}
const dustCols = () => ({ s: ["#ffffff", "#dfefff"], d: ["#f1d3a0", "#d9b07a"], v: ["#9c7a8c", "#6d5466"], g: ["#b8d79a", "#8fb97a"], h: ["#e8cfc6", "#cbb0aa"] })[regAt(P.x, P.y)] || ["#ddd"];
function footDust() { part({ x: P.x + rand(-6, 6), y: P.y, vx: rand(-15, 15), vy: rand(-25, -5), life: .35, size: 4, col: pick(dustCols()) }); snd("footstep", { vol: .25 }) }

// Melee input: a press swings, chains in the combo window, or is dropped with a lockout when too early. A press
// during a dash becomes a lunge as the dash ends. Holding the button charges; the level reached stays stored through
// dashes and hits until it is released or spent.
function meleeInput(dt, st, wp) {
  const press = P.buf.atk, down = act("attack") || MOUSE.l; delete P.buf.atk; // melee never buffers: a press counts only at the moment it lands
  if (press && !P.cuts) {
    if (P.z > 0) { if (P.atkCd <= 0 && P.dash <= 0 && P.z > PLUNGE.z) { P.plunge = true; P.vz = Math.min(P.vz, -500) } }
    else {
      P.held = 1; P.chgT = 0;
      if (P.dash > 0) P.queued = 2; // dash into attack: a lunge
      else if (P.atkCd <= 0 && P.windT <= 0) startSwing(wp, P.comboT > 0 && !P.mash);
      else if (P.atkCd <= wp.win && !P.mash) P.queued = 1; // timed press: the next combo hit starts as recovery ends
      else if (!P.queued && !P.mash) { P.mash = 1; P.atkCd += MEL.lock } // too early: dropped, short lockout, combo broken
    }
  }
  if (P.held) {
    if (!down) { P.held = 0; P.chgOn = false; P.chgT = 0; if (P.chg) P.rel = 1 } // released mid-dash: fires when the dash ends
    else {
      if (P.dash <= 0 && !P.staOut) P.chgT += dt * st.g.mod.chg; // charging pauses during a dash and while exhausted; the stored level stays
      if (!P.chgOn && P.chgT >= CHG.start) { P.chgOn = true; P.fxT = 0; snd("sword-charge", { vol: .7 }) }
      const lv = P.chgT >= CHG.full ? 2 : P.chgT >= CHG.half ? 1 : 0;
      if (lv > P.chg) chargeUp(lv);
    }
  }
  if (P.chgOn) { chargeMotes(dt); chargeHum(chgK()) } else chargeHum(-1);
  if ((P.chgOn || P.chg) && (P.fxT = (P.fxT || 0) - dt) <= 0) { P.fxT = .4; fxPlay("charge-loop", P.handX ?? P.x, P.handY ?? P.y - 28, { ang: P.aim, flip: Math.cos(P.aim) < 0, scale: P.chg > 1 ? 1.3 : 1 }) }
  if (P.rel && P.dash <= 0 && P.atkCd <= 0 && P.windT <= 0 && !P.cuts) chargedRelease(wp);
  if (P.queued && P.atkCd <= 0 && P.windT <= 0 && P.dash <= 0 && !P.cuts) { const lunge = P.queued === 2; P.queued = 0; startSwing(wp, !lunge && P.comboT > 0) }
  if (P.windT > 0 && (P.windT -= dt) <= 0) meleeSwing(st, wp);
}
function chargeUp(lv) {
  P.chg = lv; const x = P.handX ?? P.x, y = P.handY ?? P.y - 28;
  if (lv > 1) { snd("charge-full"); flash(.18, "#fff6d8"); hitstop(.03); glow(x, y, 60, "rgba(255,255,255,.9)", .2); P.sq = -.12; ring(x, y, 4, 46, "#ffffff", .3, 4); sparks(x, y, 14, ["#ffffff", "#ffe9a8", wacc()], 320); fxPlay("charge-full", x, y, { ang: P.aim, flip: Math.cos(P.aim) < 0, scale: 1 }) }
  else { snd("sword-charge", { rate: 1.25, vol: .7 }); ring(x, y, 4, 30, "#ffe9a8", .25, 3) }
}
// Sets the hit about to swing: wind-up, then recovery with no new swing, scaled by the weapon's speed.
function setHit(h) {
  const g = gear.stats(), k = COMBAT.atk / (g.spd || 1); // v2 pace
  P.hit = g.reach !== 1 ? { ...h, rng: h.rng * g.reach } : h; P.windT = h.wind * k; P.atkCd = P.windT + h.rec * k; P.comboT = P.atkCd + MEL.grace;
}
// Charged slash: the stored level becomes a heavy finisher shaped by the weapon type (great and dagger: all round,
// spear: a long piercing thrust with a big step).
function chargedRelease(wp) {
  const c = wp.chg, b = wp.hits[c.from ?? wp.hits.length - 1]; let lv = P.chg;
  if (P.staOut) lv = Math.min(lv, 1); else staSpend(STA.heavy[wtype()] + (lv > 1 ? STA.full : 0)); // a heavy costs stamina by weapon; winded, a full charge comes out half
  P.rel = 0; P.chg = 0; P.queued = 0; P.mash = 0; P.combo = wp.hits.length - 1;
  setHit({ ...b, m: wp.cm * CHG.mult[lv], wind: CHG.wind, step: (c.step || 20) + 8 * lv, rng: b.rng * c.rng, arc: b.arc * c.arc, thrust: c.thrust, side: 1, kb: CHG.kb[lv], stop: CHG.stop[lv], fin: 1, shake: .12 * lv + (b.stag ? .25 : 0), stag: (b.stag || .3) * 1.5, chg: lv, act: .2 });
  P.comboT = 0;
}
// Commits to a swing: the next hit of the combo, or the first.
function startSwing(wp, chain) {
  P.combo = chain ? (P.combo + 1) % wp.hits.length : 0; P.mash = 0; P.queued = 0;
  setHit(wp.hits[P.combo]);
}
function meleeSwing(st, wp) {
  const h = P.hit, lv = h.chg || 0, lunge = P.dashEnd > 0 && !lv, type = st.g.type, col = wacc();
  P.atkT = P.atkDur = h.act || .16; P.swingAt = T; P.hitSet = new Set(); P.fin = !!h.fin; P.chgLv = lv; P.lunge = lunge;
  P.swingM = h.m * (lunge ? 1.4 : 1);
  P.aim = assist(P.aim, h.rng + 60, .5);
  const step = h.step + (lunge ? 40 : 0), ca = Math.cos(P.aim), sa = Math.sin(P.aim);
  if (lunge) for (let i = 0; i < 4; i++) GHOST.push({ x: P.x + ca * step * i / 4, y: P.y + sa * step * i / 4, z: P.z, dir: P.dir, f: P.lastF, t: .2, col });
  moveEnt(P, ca * step, sa * step, P.z > 0, 0);
  const cx0 = P.x, cy0 = P.y - 26;
  if (h.thrust) thrustFx(cx0, cy0, P.aim, h.rng, col, lv);
  else { slashFx(cx0, cy0, P.aim + (h.side || 1) * .1, h.rng, Math.min(h.arc, 6.3), col, h.fin ? .28 : .2, h.fin ? 16 : 11); if (h.fin) slashFx(cx0, cy0, P.aim, h.rng * .7, Math.min(h.arc, 6.3), "rgba(255,255,255,.8)", .2, 6) }
  for (let i = 0; i < 5; i++) { const a = P.aim + rand(-Math.min(h.arc, 3) / 2, Math.min(h.arc, 3) / 2); part({ x: cx0 + Math.cos(a) * h.rng * .8, y: cy0 + Math.sin(a) * h.rng * .8, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: .25, size: 3, col: "#ffffff", add: 1 }) }
  if (lv && !lowFx()) for (let i = 1; i <= 5; i++) GHOST.push({ x: P.x - ca * 10 * i, y: P.y - sa * 10 * i, z: P.z, dir: P.dir, f: P.lastF, t: .3 - i * .03, col: i % 2 ? col : "#ffffff" }); // afterimages
  if (lv) { if (!h.thrust) ring(cx0, cy0, 6, h.rng, col, .25, 4); glow(cx0, cy0, h.rng * .8, "rgba(255,245,220,.6)", .2); fxPlay("charge-release", cx0 + ca * 20, cy0 + sa * 20, { ang: P.aim, scale: 1.5 + .5 * lv }); snd("charge-release"); snd("swing-" + type, { rate: .85 }) }
  else snd("swing-" + type, { rate: 1 + P.combo * .06 });
  if (lunge) { ring(cx0, cy0, 4, 40, col, .2, 3); snd("dash", { rate: 1.3, vol: .6 }) }
  if (lv && wid() === "inferno-greatsword") { // Scorched Path: a burning trail, and a fire wave on a full charge
    for (let i = -2; i <= 2; i++) { const b = P.aim + i * .5, r = h.rng * .7; trFx(P.x + Math.cos(b) * r, P.y + Math.sin(b) * r * .7 - 6, 2); zone({ x: P.x + Math.cos(b) * r, y: P.y + Math.sin(b) * r * .7, r: 30, life: 3, every: .4, m: .15, burn: 2, cols: ["#ff6a3d", "#ffb347", "#3a1a1a"] }) }
    if (lv > 1) { const p = shoot({ x: cx0, y: cy0, vx: ca * 560, vy: sa * 560, kind: "crescent", mine: true, mult: 2, pierce: 99, r: 38, life: .7, ghost: 1, col: "#ff4a2a", trail: "#ffb347" }); p.burn = 3; snd("fire-breath", { vol: .6 }) }
  }
  shake(h.shake || .03);
}
// The weapon type's hit shape: an arc, or a straight thrust line for spears.
function inHit(h, ex, ey, r) {
  const qx = ex - P.x, qy = ey - (P.y - 26), d = Math.hypot(qx, qy);
  if (h.thrust) { const ca = Math.cos(P.aim), sa = Math.sin(P.aim), along = qx * ca + qy * sa; return along > -10 && along < h.rng + r && Math.abs(-qx * sa + qy * ca) < 16 + r }
  if (d > h.rng + r) return false;
  return h.arc > 6.2 || Math.abs(angDiff(Math.atan2(qy, qx), P.aim)) <= h.arc / 2 + r / Math.max(d, 1);
}
function meleeHits(st, wp) {
  const h = P.hit; if (!P.hitSet || !h) return;
  for (const e of allFoes()) {
    if (e.dead || P.hitSet.has(e) || !inHit(h, e.x, e.y - (e.h || 40) / 2, e.r || 16)) continue;
    P.hitSet.add(e);
    let m = P.swingM; const tip = h.thrust && wid() === "wanderer-spear" && (e.x - P.x) * Math.cos(P.aim) + (e.y - (e.h || 40) / 2 - P.y + 26) * Math.sin(P.aim) > h.rng * .62; // Long Reach: the tip
    if (tip) { m *= 1.35; trFx(e.x, e.y - (e.h || 40) / 2, 2, { ang: P.aim, flip: Math.cos(P.aim) < 0 }); popText(e.x, e.y - (e.h || 40) - 24, "TIP", "#e8dcc0") }
    const d = dealDmg(e, m, { kb: h.kb * (P.lunge ? 1.5 : 1), ang: P.aim, stop: h.stop, melee: 1 });
    if (d && !e.dead) traitHit(e, d, h);
    if (h.stag && d) { // heavy hits: foes reel, bosses lose extra poise (js/bosses.js staggers them past their limit)
      if (e.boss) e.poise = (e.poise || 0) + d * h.stag * .5 * (wid() === "cinder-hammer" ? 1.6 : 1); else if (!e.dead) { e.st = "rec"; e.t = Math.max(e.t || 0, h.stag) }
      snd("hit-heavy"); fxPlay("impact", e.x, e.y - (e.h || 40) / 2, { scale: 2 });
    }
    if (d && !e.dead && Math.random() < .25) elemProc(e, st.g.element, d);
  }
  // The slash itself deflects enemy projectiles it touches.
  for (const p of PROJ) if (!p.mine && p.reflect && inHit(h, p.x, p.y, 8)) reflectProj(p, false);
}
// Weapon element on a quarter of the hits: fire burns, ice slows normal foes, storm arcs to the nearest other foe.
function elemProc(e, el, d) {
  if (el === "fire") inflict(e, "burn", 2);
  else if (el === "ice" && !e.boss) inflict(e, "freeze", .8);
  else if (el === "storm") { let o = null, bd = 140; for (const f of allFoes()) { if (f === e || f.dead) continue; const q = dist(e.x, e.y, f.x, f.y); if (q < bd) { bd = q; o = f } }
    if (o) { sparks(o.x, o.y - (o.h || 40) / 2, 8, ["#ffffff", "#7ad8ff"], 300); dealDmg(o, .4, { kb: 0, stop: 0, ultGain: .5, cols: ["#ffffff", "#7ad8ff"] }) } }
}
// v2 statuses on foes and bosses. inflict(e, kind, s): burn (damage over time), freeze (normal foes frozen; bosses
// chilled: e.chillT), stun (normal foes reel; bosses lose poise), breach, dazzle, hex (e.<kind>T: the boss takes more,
// vulnK). Bosses that resist a status (gear.resists) shrug it off with a RESIST text. Returns true if it took.
// For js/bosses.js (BOSSES stream): foeSlow(b) is the dt multiplier for a chilled or dazzled boss (1 = normal speed).
const resisted = (e, kind) => !!e.boss && gear.resists(e.id, kind === "chill" ? "freeze" : kind, e.cfg);
function inflict(e, kind, s) {
  if (!e || e.dead) return false;
  if (resisted(e, kind)) { if (T - (e.resT || 0) > 1.5) { e.resT = T; popText(e.x, e.y - (e.h || 40) - 20, "RESIST", "#a8a0b8") } return false }
  if (kind === "burn") e.burn = Math.max(e.burn || 0, s);
  else if (kind === "freeze" || kind === "chill") { if (e.boss) e.chillT = Math.max(e.chillT || 0, T + s); else e.frozen = Math.max(e.frozen || 0, s) }
  else if (kind === "stun" || kind === "dazzle" && !e.boss) { if (e.boss) e.poise = (e.poise || 0) + 12 * s; else { e.st = "rec"; e.t = Math.max(e.t || 0, s) } }
  else e[kind + "T"] = Math.max(e[kind + "T"] || 0, T + s); // breach, dazzle (bosses), hex
  return true;
}
const vulnK = e => (e.chillT > T ? 1.15 : 1) * (e.breachT > T ? 1.25 : 1) * (e.dazzleT > T ? 1.1 : 1) * (e.hexT > T ? 1.15 : 1);
function foeSlow(e) { return (e.chillT > T ? .75 : 1) * (e.dazzleT > T ? .85 : 1) }
// The equipped weapon's trait on a melee hit that landed (gear.js TR has the player-facing text).
function traitHit(e, d, h) {
  const w = wid(), y = e.y - (e.h || 40) / 2, top = e.y - (e.h || 40) - 40;
  if (w === "cinder-blade") { // Ember Edge: heat stacks, the 4th ignites
    e.heat = (e.heatT > T ? e.heat || 0 : 0) + (h.chg ? 2 : 1); e.heatT = T + 4;
    if (e.heat >= 4) { e.heat = 0; popText(e.x, top, "IGNITE", "#ff9a4a", true); blast(e.x, e.y, 70, 1.4, FIRE, { glow: "rgba(255,140,60,.8)", kb: 60, hit: f => inflict(f, "burn", 4) }); trFx(e.x, y, 2); snd("fireball-explode", { vol: .6, rate: 1.2 }) }
  } else if (w === "frost-blade") { // Rime: frost builds, full frost freezes or chills
    e.frost = (e.frost || 0) + (h.chg ? 45 : h.fin ? 25 : 14);
    if (e.frost >= 100) { e.frost = 0; if (inflict(e, "freeze", e.boss ? 4 : 2)) { popText(e.x, top, e.boss ? "CHILLED" : "FROZEN", "#bfe6ff", true); trFx(e.x, y, 2); ring(e.x, y, 6, 70, "#bfe6ff", .35, 5); burst(e.x, y, 14, ICE, 220, .5, 4); snd("ice-shatter", { vol: .6 }) } }
  } else if (w === "storm-spear") { // Static Charge: every 4th hit discharges and arcs
    if ((e.stat = (e.statT > T ? e.stat || 0 : 0) + 1, e.statT = T + 4, e.stat) >= 4) { e.stat = 0; bolt(e.x, y - 140, e.x, y, "#9fe3ff"); trFx(e.x, y, 2); glow(e.x, y, 50, "rgba(160,220,255,.9)", .15); snd("hit-crit", { rate: .7 });
      dealDmg(e, 1, { kb: 0, stop: .04, cols: STORM, noCounter: 1 }); inflict(e, "stun", .8);
      for (const f of near(e.x, e.y, 150).filter(f => f !== e).slice(0, 2)) { bolt(e.x, y, f.x, f.y - (f.h || 40) / 2, "#9fe3ff"); dealDmg(f, .6, { kb: 0, stop: 0, cols: STORM, noCounter: 1 }); inflict(f, "stun", .5) } }
  } else if (w === "pharaoh-scythe") { // Reap: bleed stacks, the 5th haemorrhages
    if (resisted(e, "bleed")) return inflict(e, "bleed", 0);
    e.bleed = Math.min(5, (e.bleedT > T ? e.bleed || 0 : 0) + 1); e.bleedT = T + 6;
    if (e.bleed >= 5) { e.bleed = 0; popText(e.x, top, "HAEMORRHAGE", "#ff4a5a", true); trFx(e.x, y, 2); burst(e.x, y, 18, ["#ffffff", "#ff4a5a", "#8a1a2a"], 260, .5, 5); snd("hit-heavy", { rate: .8 }); dealDmg(e, 3, { kb: 0, stop: .06, noCounter: 1, cols: ["#ffffff", "#ff4a5a", "#8a1a2a"] }) }
  } else if (w === "wraith-scythe") { // Soul Harvest (life steal is in dealDmg): chill and mana
    if (!e.boss) inflict(e, "freeze", .5);
    if ((P.soulN = (P.soulN || 0) + 1) % 8 === 0) { const st = stats(); me.mp = Math.min(st.mmp, me.mp + 10); popText(P.x, P.y - 80, "+10 MP", "#9fc3ff"); trFx(P.x, P.y - 28, 2) }
  } else if (w === "lockbreaker" && e.boss && (h.fin || h.chg === 2) && inflict(e, "breach", 5)) { popText(e.x, top, "BREACH", "#ffd45c", true); ring(e.x, y, 8, 90, "#ffd45c", .4, 5); trFx(e.x, y, 2) }
}
// Statuses over time: bosses burn here (normal foes burn in js/foes.js), frost and stacks fade, and status motes show.
function updStatus(dt) {
  for (const e of allFoes()) {
    if (e.dead) continue;
    if (e.frost > 0) e.frost = Math.max(0, e.frost - 10 * dt);
    if (e.boss && e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT || 0) - dt; if (Math.random() < .3) part({ x: e.x + rand(-e.r, e.r) * .6, y: e.y - rand(0, e.h || 60), vy: -60, life: .4, size: 4, col: pick(["#ffd27a", "#ff8a3a"]), add: 1 });
      if (e.burnT <= 0) { e.burnT = .5; dealDmg(e, .12, { kb: 0, stop: 0, ultGain: 0, noCounter: 1, dot: 1 }); if (e.dead) continue } }
    if (lowFx() || Math.random() > .15) continue;
    const x = e.x + rand(-(e.r || 16), e.r || 16) * .7, y = e.y - rand(0, e.h || 40);
    if (e.chillT > T) part({ x, y, vy: -20, life: .6, size: 3, col: "#dff4ff" });
    if (e.bleedT > T && e.bleed) part({ x, y, vy: 40, g: 300, life: .5, size: 3, col: "#c8283a" });
    if (e.breachT > T) part({ x, y, vy: -40, life: .4, size: 3, col: "#ffd45c", add: 1 });
    if (e.dazzleT > T) part({ x, y: e.y - (e.h || 40) - 8, vx: rand(-30, 30), life: .4, size: 3, col: "#fff2a8", add: 1 });
  }
}
// Stack pips over foes (heat, bleed, static, unlock) and the frost bar, drawn above everything.
function drawStatus() {
  for (const e of allFoes()) {
    if (e.dead || !(e.heatT > T || e.bleedT > T || e.statT > T || e.keyT > T || e.frost > 0)) continue;
    const pips = [[e.heatT > T ? e.heat : 0, 4, "#ff8a3a"], [e.bleedT > T ? e.bleed : 0, 5, "#e0304a"], [e.statT > T ? e.stat : 0, 4, "#9fe3ff"], [e.keyT > T ? e.keyN : 0, 5, "#ffd45c"]].filter(p => p[0] > 0);
    const x0 = Math.round(e.x), y0 = Math.round(e.y - (e.h || 40) - (e.boss ? 24 : 14));
    pips.forEach(([n, mx, col], j) => { for (let i = 0; i < mx; i++) { cx.fillStyle = "#0f0a1e"; cx.fillRect(x0 - mx * 4 + i * 8, y0 - j * 7, 6, 5); if (i < n) { cx.fillStyle = col; cx.fillRect(x0 - mx * 4 + i * 8 + 1, y0 - j * 7 + 1, 4, 3) } } });
    if (e.frost > 0) { cx.fillStyle = "#0f0a1e"; cx.fillRect(x0 - 20, y0 + 6, 40, 4); cx.fillStyle = "#bfe6ff"; cx.fillRect(x0 - 19, y0 + 7, Math.round(38 * e.frost / 100), 2) }
  }
}
// Spear thrust: a narrow streak along the aim (the pixelfx sheet when js/fx.js has one).
function thrustFx(x, y, a, len, col, lv) {
  if (FX.thrust && FX.thrust(x, y, a, len, lv)) return;
  for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 3, v = len * (9 - i); part({ x: x - Math.sin(a) * o, y: y + Math.cos(a) * o, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .12, size: i % 3 ? 2 : 4, col: i % 2 ? col : "#ffffff", kind: "spark", drag: 16, add: 1 }) }
  if (lv) ring(x + Math.cos(a) * len, y + Math.sin(a) * len, 4, 30 + 10 * lv, col, .2, 3);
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
          dealDmg(e, p.mult, { refl: p.refl, mag: p.mag, kb: p.kind === "arrow" ? 40 : 30, ang: Math.atan2(p.vy, p.vx), stop: .03 }); if (p.burn) e.burn = Math.max(e.burn || 0, p.burn);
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
// Behind a boss (the y-sort draws it over the hero) the hero shows as a faint light silhouette, so melee range stays readable.
function heroXray() {
  const b = activeBoss; if (!b || P.dead || !P.lastF || b.y <= P.y || b.y - P.y > (b.h || 90) || Math.abs(b.x - P.x) > (b.r || 40) + 24) return;
  cx.globalAlpha = .4; drawHero(cx, P.x, P.y - P.z, heroPx(), P.lastF, null, null, { tint: "#fff6d8", sq: P.sq }); cx.globalAlpha = 1;
}
function drawProj() {
  drawStatus(); heroXray();
  for (const p of PROJ) {
    const a = Math.atan2(p.vy, p.vx);
    if (p.lob) { shadow(lerp(p.sx, p.tx, p.lt / p.ld), lerp(p.sy, p.ty, p.lt / p.ld), p.r, .25) }
    cx.save(); cx.translate(Math.round(p.x), Math.round(p.y));
    switch (p.kind) {
      case "arrow": if (FX.proj(p, a)) break; cx.rotate(a); cx.fillStyle = p.tint || "#7a5a3a"; cx.fillRect(-14, -1, 20, 3); cx.fillStyle = p.tint || "#e8e8f0"; cx.fillRect(6, -3, 6, 7); cx.fillStyle = "#f4f0ff"; cx.fillRect(-16, -3, 4, 7); break;
      case "bolt": if (FX.proj(p, a)) break; { const g = cx.createRadialGradient(0, 0, 0, 0, 0, p.r * 2); g.addColorStop(0, "#ffffff"); g.addColorStop(.4, p.tint || p.col); g.addColorStop(1, "rgba(0,0,0,0)"); cx.globalCompositeOperation = "lighter"; cx.fillStyle = g; cx.fillRect(-p.r * 2, -p.r * 2, p.r * 4, p.r * 4) } break;
      case "fire": if (FX.proj(p, a)) break; { const r = p.r, f = Math.sin(T * 30) * 1.5; cx.globalCompositeOperation = "lighter"; const g = cx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2); g.addColorStop(0, "rgba(255,180,90,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.fillRect(-r * 2.2, -r * 2.2, r * 4.4, r * 4.4); cx.globalCompositeOperation = "source-over";
        cx.fillStyle = p.tint || "#ff5a3a"; cx.fillRect(-r, -r + 2, r * 2, r * 2 - 4); cx.fillRect(-r + 2, -r, r * 2 - 4, r * 2); cx.fillStyle = "#ffb347"; cx.fillRect(-r * .6 + f, -r * .6, r * 1.2, r * 1.2); cx.fillStyle = "#fff2c0"; cx.fillRect(-r * .3 + f, -r * .3, r * .6, r * .6) } break;
      case "crescent": cx.rotate(a); cx.globalCompositeOperation = "lighter"; cx.fillStyle = p.col || CLS[me.ci].ac; cx.beginPath(); cx.arc(-10, 0, p.r, -1.2, 1.2); cx.arc(-22, 0, p.r - 4, 1.1, -1.1, true); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(-10, 0, p.r, -.6, .6); cx.arc(-16, 0, p.r - 4, .5, -.5, true); cx.fill(); break;
      case "bfx": if (drawProjBfx(p)) break; // boss effect sprite (js/bosses.js); falls back to the square below
      default: { const col = p.tint || p.col || "#ff7a5a"; if (p.sprite && drawSpr(p.sprite, "idle", T, 0, p.r, false)) break; cx.fillStyle = "rgba(36,20,60,.5)"; cx.fillRect(-p.r - 2, -p.r - 2, p.r * 2 + 4, p.r * 2 + 4); cx.fillStyle = col; cx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); cx.fillStyle = "rgba(255,255,255,.7)"; cx.fillRect(-p.r * .5, -p.r * .5, p.r * .6, p.r * .6) }
    }
    cx.restore();
  }
}

/* ---------- Skills and ultimates ---------- */
function useSkill(st) { P.castAt = T; P.casting = 1; skillBody(st); P.casting = 0 }
function skillBody(st) {
  const w = gear.weapon(), sk = w.skill, a = P.aim; P.skillCd = sk.cd;
  snd("magic-cast"); flash(.08, w.accent); relay({ k: "sk", id: w.id, a: +a.toFixed(2) });
  popText(P.x, P.y - 86, sk.n, w.accent, true);
  SKILLS[w.id](a, w.accent, st);
}
// Effects other players should see (js/net.js sends them with the state message, then calls peerFx on their side).
const FXOUT = [];
function relay(ev) { if (window.NET && NET.on && FXOUT.length < 8) FXOUT.push(ev) }
// Skill helpers. Damage is x the weapon's attack, like the swings; foes are "near" by body edge.
const near = (x, y, R) => allFoes().filter(e => !e.dead && dist(x, y, e.x, e.y) < R + (e.r || 16));
function blast(x, y, R, m, cols, o = {}) { // a flat area hit with its own colours (explode() is the fire one)
  ring(x, y, 8, R, cols[0], .35, 6); ring(x, y, 4, R * .7, "#ffffff", .3, 3); glow(x, y - 10, R, o.glow || "rgba(255,255,255,.5)", .25);
  burst(x, y - 10, lowFx() ? 6 : Math.round(R / 5), cols, R * 3, .5, 5, -60); shake(clamp(R / 300, .1, .45));
  for (const e of near(x, y, R)) { dealDmg(e, m, { kb: o.kb ?? 90, stop: .03, ang: Math.atan2(e.y - y, e.x - x), cols }); if (o.hit) o.hit(e) }
}
function bolt(x0, y0, x1, y1, col) { // a jagged lightning line made of sparks
  const n = 7; let px = x0, py = y0;
  for (let i = 1; i <= n; i++) { const k = i / n, x = lerp(x0, x1, k) + (i < n ? rand(-10, 10) : 0), y = lerp(y0, y1, k) + (i < n ? rand(-10, 10) : 0);
    for (let j = 0; j < 3; j++) part({ x: lerp(px, x, j / 3), y: lerp(py, y, j / 3), life: .18, size: j ? 2 : 4, col: j ? col : "#ffffff", add: 1 }); px = x; py = y }
}
// Timed and lasting skill parts: later(t, f) runs f after t s of game time (hit-stop pauses it); zone() is a ground area
// that hits what stands in it every `every` s (optional pull toward its centre for normal foes, burn, freeze).
function later(t, f) { (P.later = P.later || []).push({ t, f }) }
function zone(o) { (P.zones = P.zones || []).push(Object.assign({ t: 0, tick: 0, every: .3, m: .3 }, o)) }
function updZones(dt) {
  if (P.later) for (let i = P.later.length - 1; i >= 0; i--) if ((P.later[i].t -= dt) <= 0) { const f = P.later[i].f; P.later.splice(i, 1); f() }
  if (P.zones) for (let i = P.zones.length - 1; i >= 0; i--) {
    const z = P.zones[i]; z.t += dt; if (z.t >= z.life) { P.zones.splice(i, 1); continue }
    if (z.follow) { z.x = P.x; z.y = P.y } // a ward that moves with the hero
    if (Math.random() < (lowFx() ? .3 : .9)) { const b = rand(0, 6.283), r = rand(0, z.r); part({ x: z.x + Math.cos(b) * r, y: z.y + Math.sin(b) * r * .55, vx: z.pull ? -Math.sin(b) * 120 : 0, vy: z.pull ? Math.cos(b) * 60 : -rand(20, 60), life: .45, size: pick([3, 4, 6]), col: pick(z.cols), add: 1 }) }
    if (z.pull) for (const e of near(z.x, z.y, z.r + 40)) if (!e.boss) { const d = Math.max(1, dist(z.x, z.y, e.x, e.y)); e.x += (z.x - e.x) / d * z.pull * dt; e.y += (z.y - e.y) / d * z.pull * dt }
    if ((z.tick -= dt) <= 0) { z.tick = z.every; for (const e of near(z.x, z.y, z.r)) { dealDmg(e, z.m, { kb: z.kb || 0, ang: Math.atan2(e.y - z.y, e.x - z.x), stop: 0, ultGain: .5, cols: z.cols, mag: z.mag }); if (z.burn) inflict(e, "burn", z.burn); if (z.hit) z.hit(e) } }
  }
  if (P.keys) { // Key Ring: 3 keys orbit, each foe takes a hit at most every .35 s
    if ((P.keys.t -= dt) <= 0) P.keys = null;
    else for (let i = 0; i < 3; i++) { const b = T * 5 + i * 2.094, x = P.x + Math.cos(b) * 62, y = P.y - 24 + Math.sin(b) * 38;
      if (Math.random() < .4) part({ x, y, life: .3, size: 3, col: pick(["#ffd45c", "#fff2a8"]), add: 1 });
      for (const e of near(x, y + 24, 14)) if ((P.keys.cool.get(e) || 0) < T) { P.keys.cool.set(e, T + .35); dealDmg(e, .45, { kb: 40, stop: .02, ultGain: .5, ang: b + 1.57, cols: ["#ffd45c", "#fff2a8", "#ffffff"] }); snd("hit-crit", { rate: 1.6, vol: .4 }) } }
  }
}
function drawKeys() {
  if (!P.keys) return;
  for (let i = 0; i < 3; i++) { const b = T * 5 + i * 2.094, x = P.x + Math.cos(b) * 62, y = P.y - 24 - P.z + Math.sin(b) * 38;
    cx.save(); cx.translate(x, y); cx.rotate(b + 1.57); cx.scale(.55, .55); if (!gear.icon(cx, "keyblade", -20, -20, 40)) { cx.fillStyle = "#ffd45c"; cx.fillRect(-3, -12, 6, 24) } cx.restore() }
}
// A straight rush that hits everything it passes (Piercing Rush, Lightning Lunge): moves now, i-frames on.
function rush(a, len, m, cols, onHit) {
  const x0 = P.x, y0 = P.y, hit = new Set(); moveEnt(P, Math.cos(a) * len, Math.sin(a) * len); P.iframes = Math.max(P.iframes, .25); P.dashEnd = .2;
  for (let i = 0; i < 6; i++) GHOST.push({ x: lerp(x0, P.x, i / 6), y: lerp(y0, P.y, i / 6), z: P.z, dir: P.dir, f: P.lastF, t: .3, col: cols[1] });
  for (const e of allFoes()) { if (e.dead) continue; const L = Math.max(1, dist(x0, y0, P.x, P.y)), ux = (P.x - x0) / L, uy = (P.y - y0) / L, k = clamp((e.x - x0) * ux + (e.y - y0) * uy, 0, L);
    if (dist(x0 + ux * k, y0 + uy * k, e.x, e.y) < (e.r || 16) + 24) { hit.add(e); dealDmg(e, m, { kb: 120, stop: .05, ang: a, cols }); if (onHit) onHit(e) } }
  return hit;
}
const ICE = ["#ffffff", "#bfe6ff", "#8fd0ff"], FIRE = ["#fff2c0", "#ffb347", "#ff6a3d"], GOLD = ["#ffffff", "#fff2a8", "#ffd45c"], SAND = ["#fff2c8", "#ffcf5a", "#c8963a"], STORM = ["#ffffff", "#9fe3ff", "#f4ff7a"];
// Signature skills by weapon id: (aim, accent colour, stats). Wanderer weapons get simple ones; boss weapons show their boss.
const SKILLS = {
  "wanderer-sword": (a, c) => { slashFx(P.x, P.y - 26, a, 80, 2.6, c, .3, 18); skFx(P.x, P.y - 26, 2, skAim(a)); shoot({ x: P.x, y: P.y - 26, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, kind: "crescent", mine: true, mult: 1.8, pierce: 99, r: 30, life: .6, ghost: 1, col: c }); snd("swing-sword") },
  "wanderer-hammer": (a, c) => { fxPlay("gs-great-h", P.x, P.y - 26, { ang: Math.cos(a) < 0 ? Math.PI : 0, scale: 3 }); skFx(P.x + Math.cos(a) * 30, P.y + Math.sin(a) * 20, 4); blast(P.x + Math.cos(a) * 30, P.y + Math.sin(a) * 20, 105, 2, ["#e8d8b8", "#b8a890", "#ffffff"], { kb: 200 }); snd("hit-heavy"); hitstop(.06) },
  "wanderer-spear": (a, c) => { skFx(P.x, P.y - 26, 2, skAim(a)); rush(a, 150, 1.6, ["#ffffff", c, "#ffffff"]); snd("dash-chain") },
  "wanderer-daggers": (a, c) => { skFx(P.x, P.y - 28, 2, skAim(a)); for (let i = -2; i <= 2; i++) { const b = a + i * .18; shoot({ x: P.x, y: P.y - 28, vx: Math.cos(b) * 700, vy: Math.sin(b) * 700, kind: "arrow", mine: true, mult: .7, pierce: 0, life: .5, trail: c }) } snd("swing-dagger", { rate: 1.2 }) },
  "cinder-blade": (a) => { slashFx(P.x, P.y - 26, a, 80, 2.6, "#ff7a3a", .3, 18); skFx(P.x, P.y - 26, 2, skAim(a)); const p = shoot({ x: P.x, y: P.y - 26, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, kind: "crescent", mine: true, mult: 2.2, pierce: 99, r: 34, life: .65, ghost: 1, col: "#ff7a3a", trail: "#ffb347" });
    p.burn = 3; snd("swing-sword"); snd("fireball-explode", { vol: .4, rate: 1.4 }) },
  "frost-blade": () => { const R = 140; skFx(P.x, P.y - 10, 4); blast(P.x, P.y - 10, R, 1.6, ICE, { glow: "rgba(180,230,255,.7)", hit: e => { if (!e.boss) e.frozen = 2.2 } });
    if (!lowFx()) for (let i = 0; i < 24; i++) { const k = i / 24 * 6.283; part({ x: P.x, y: P.y - 20, vx: Math.cos(k) * 420, vy: Math.sin(k) * 250, life: .4, size: 6, col: pick(ICE), drag: 5 }) } snd("ice-shatter"); hitstop(.06) },
  "keyblade": () => { P.keys = { t: 6, cool: new Map() }; skFx(P.x, P.y - 24, 2); ring(P.x, P.y - 24, 10, 70, "#ffd45c", .4, 4); burst(P.x, P.y - 30, 16, GOLD, 220, .5, 4); snd("level-up", { rate: 1.5, vol: .6 }) },
  "cinder-hammer": (a) => { fxPlay("gs-great-h", P.x, P.y - 26, { ang: Math.cos(a) < 0 ? Math.PI : 0, scale: 3 }); skFx(P.x + Math.cos(a) * 60, P.y + Math.sin(a) * 40, 4); blast(P.x + Math.cos(a) * 30, P.y + Math.sin(a) * 20, 95, 2, FIRE, { glow: "rgba(255,150,70,.7)" }); snd("hit-heavy"); hitstop(.07);
    for (const s of [-.45, 0, .45]) for (let i = 1; i <= 3; i++) later(i * .08, () => zone({ x: P.x + Math.cos(a + s) * 55 * i, y: P.y + Math.sin(a + s) * 40 * i, r: 26, life: 3, every: .4, m: .15, burn: 2, cols: ["#ff6a3d", "#ffb347", "#3a1a1a"] })) },
  "inferno-greatsword": (a) => { const x = P.x, y = P.y; for (let i = 1; i <= 3; i++) later(i * .12, () => { const wx = x + Math.cos(a) * 70 * i, wy = y + Math.sin(a) * 50 * i; blast(wx, wy, 60 + 10 * i, 1.1, FIRE, { glow: "rgba(255,120,50,.8)", kb: 60, hit: e => { e.burn = Math.max(e.burn || 0, 2) } }); fxPlay("sk-inferno-greatsword", wx, wy - 20, { scale: 2 }); snd("fireball-explode", { vol: .7 }) }); snd("swing-great") },
  "lockbreaker": (a) => { const L = Math.min(190, dist(P.x, P.y, P.mx ?? P.x, P.my ?? P.y) || 150); P.z = 1; P.vz = 520; P.iframes = Math.max(P.iframes, .6); moveEnt(P, Math.cos(a) * L, Math.sin(a) * L); snd("swing-great", { rate: .8 });
    later(.32, () => { blast(P.x, P.y, 130, 3, GOLD, { glow: "rgba(255,230,140,.8)", kb: 220, hit: e => { if (e.boss) e.poise = (e.poise || 0) + 8 } }); fxPlay("sk-lockbreaker", P.x, P.y, { scale: 4 }); snd("hit-heavy"); snd("charge-release"); hitstop(.1); FX.zoom = Math.max(FX.zoom, lowFx() ? 0 : .06) }) },
  "dragonfang-spear": () => { skFx(P.x, P.y - 26, 2, skAim(P.aim)); P.breath = .8; P.breathK = 1; snd("fire-breath") },
  "storm-spear": (a) => { skFx(P.x, P.y - 26, 2, skAim(a)); const hit = rush(a, 170, 1.6, STORM); let from = [...hit][0], left = 4; const done = new Set(hit); snd("dash-perfect"); snd("hit-crit", { rate: .7 });
    const jump = () => { if (!from || left-- <= 0) return; const nx = near(from.x, from.y, 160).filter(e => !done.has(e)).sort((p, q) => dist(from.x, from.y, p.x, p.y) - dist(from.x, from.y, q.x, q.y))[0]; if (!nx) return;
      bolt(from.x, from.y - 30, nx.x, nx.y - 30, "#9fe3ff"); done.add(nx); dealDmg(nx, .8, { kb: 40, stop: .02, cols: STORM }); from = nx; later(.07, jump) }; later(.05, jump) },
  "pharaoh-scythe": (a) => { const x = P.x + Math.cos(a) * 130, y = P.y + Math.sin(a) * 90; zone({ x, y, r: 70, life: 2.5, every: .3, m: .35, pull: 150, cols: SAND }); ring(x, y, 10, 90, "#ffcf5a", .5, 5); fxPlay("sk-pharaoh-scythe", x, y, { scale: 4 }); snd("sand-rumble") },
  "wraith-scythe": (a) => { const x0 = P.x, y0 = P.y; GHOST.push({ x: x0, y: y0, z: 0, dir: P.dir, f: P.lastF, t: .8, col: "#bff3ff" }); moveEnt(P, Math.cos(a) * 140, Math.sin(a) * 140); P.iframes = Math.max(P.iframes, .3);
    smoke(x0, y0 - 20, "#bfe6ff", .5); fxPlay("sk-wraith-scythe", P.x, P.y - 20, { scale: 4 }); blast(P.x, P.y - 10, 110, 1.8, ICE, { glow: "rgba(180,230,255,.6)" }); snd("swing-spear");
    later(.8, () => { blast(x0, y0 - 10, 85, 1.2, ICE, { hit: e => { if (!e.boss) e.frozen = 1.5 } }); snd("ice-shatter") }) },
  "stormhorn-daggers": () => { skFx(P.x, P.y - 28, 2); const list = allFoes().filter(e => !e.dead && dist(P.x, P.y, e.x, e.y) < 360).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y)).slice(0, 4);
    if (!list.length) { rush(P.aim, 150, 1, STORM); return } P.cuts = { t: .05, list, m: 1.1, cols: STORM, bolt: 1 }; snd("dash-perfect") },
  "sun-daggers": () => { skFx(P.x, P.y - 28, 4); flash(lowFx() ? .1 : .3, "#fff2c8"); glow(P.x, P.y - 30, 150, "rgba(255,230,150,.9)", .3);
    for (let i = 0; i < 10; i++) { const b = i / 10 * 6.283; shoot({ x: P.x, y: P.y - 28, vx: Math.cos(b) * 620, vy: Math.sin(b) * 620, kind: "arrow", mine: true, mult: .8, pierce: 1, life: .45, trail: "#ffcf5a" }) } snd("charge-release") },
};
// Mana spells (v2). js/rpg.js owns the list, unlocks, loadout (Z X C V), MP and cooldowns and calls
// castSpell(id, { power, x, y, aim }) -> true when cast here (false: RPG runs its own fallback). power multiplies the
// damage; x, y is the aim point in world px (default: the mouse aim). Elements: fire, frost, storm, shadow, earth.
// mend, golem, forge, wraith and keys are buffs RPG runs itself. void and drain are extra shadow spells for RPG to use.
const SPELLS = {
  boar: { n: "Gore Rush", el: "earth", d: "Charge forward, goring and stunning everything in the way." },
  stag: { n: "Thunder Mark", el: "storm", d: "Mark the ground; lightning strikes it a moment later and stuns." },
  mushroom: { n: "Spore Cloud", el: "shadow", d: "A poison cloud: foes inside take damage and are hexed (take 15% more)." },
  meadow5: { n: "Bramble Ward", el: "earth", d: "A ring of thorns around you for 5 s that cuts and pushes foes back." },
  scarab: { n: "Scarab Swarm", el: "earth", d: "Three golden beetles that seek out foes." },
  sandworm: { n: "Quicksand", el: "earth", d: "A pit that drags foes in, slows them and grinds them down." },
  dune9: { n: "Sandstep", el: "shadow", d: "Blink to the aim point untouchable; foes where you land are hexed." },
  pharaoh: { n: "Sun Beam", el: "fire", d: "A beam of sunlight along the aim that dazzles." },
  volcano13: { n: "Eruption", el: "fire", d: "Three rings of fire burst out from you and burn." },
  dragon: { n: "Dragonfire", el: "fire", d: "Breathe a cone of dragonfire." },
  yeti: { n: "Glacial Spikes", el: "frost", d: "A line of ice spikes erupts along the aim and freezes." },
  frost19: { n: "Blizzard", el: "frost", d: "A storm of ice at the aim point that chills and freezes." },
  void: { n: "Void Orb", el: "shadow", d: "A slow orb of darkness that pulls foes in and hexes them." },
  drain: { n: "Soul Drain", el: "shadow", d: "Tether the nearest foe and drain its life for 1.5 s." },
};
function castSpell(id, o = {}) {
  if (P.dead || P.cuts || !SPELLS[id]) return false;
  const pw = o.power || 1, st = stats(), k = pw * (st.spellK || 1), a = o.aim ?? P.aim, aimPt = o.aim != null || !MOUSE.used || P.mx == null, tx = o.x ?? (aimPt ? P.x + Math.cos(a) * 160 : P.mx), ty = o.y ?? (aimPt ? P.y + Math.sin(a) * 160 : P.my);
  const ta = Math.atan2(ty - P.y, tx - P.x), sp = SPELLS[id], C = { fire: FIRE, frost: ICE, storm: STORM, shadow: ["#e0c8ff", "#8a5ad8", "#2a1a3e"], earth: SAND }[sp.el];
  P.castAt = T; P.casting = 1; heroPose("cast", .3); relay({ k: "sp", id, a: +a.toFixed(2) });
  popText(P.x, P.y - 86, sp.n, C[1], true); glow(P.x, P.y - 30, 40, "rgba(255,255,255,.5)", .15);
  P.spellTags = [sp.el, "spell"]; try { (SPELLFX[id])(k, a, tx, ty, ta, C) } finally { P.casting = 0; P.spellTags = null } // instant spell hits carry the element as tags
  return true;
}
const SPELLFX = {
  boar: (k, a, tx, ty, ta, C) => { rush(ta, 210, 1.8 * k, ["#ffffff", "#c87a4a", "#ffffff"], e => inflict(e, "stun", .8)); snd("dash-chain", { rate: .7 }); snd("hit-heavy", { vol: .6 }); shake(.2) },
  stag: (k, a, tx, ty, ta, C) => { ring(tx, ty, 80, 8, "#9fe3ff", .45, 3); snd("telegraph", { vol: .5 });
    later(.45, () => { bolt(tx, ty - 260, tx, ty, "#9fe3ff"); bolt(tx + 10, ty - 260, tx - 6, ty, "#ffffff"); flash(.1, "#cfe6ff"); snd("hit-crit", { rate: .6 }); P.casting = 1; blast(tx, ty, 80, 3 * k, STORM, { kb: 40, hit: e => inflict(e, "stun", 1) }); P.casting = 0 }) },
  mushroom: (k, a, tx, ty, ta, C) => { zone({ x: tx, y: ty, r: 80, life: 4, every: .35, m: .22 * k, mag: 1, cols: ["#b8e07a", "#6aa84a", "#3a4a2a"], hit: e => inflict(e, "hex", 3) }); snd("spore-burst"); burst(tx, ty, 16, ["#b8e07a", "#6aa84a"], 160, .6, 5, -40) },
  meadow5: (k) => { zone({ x: P.x, y: P.y, r: 70, life: 5, every: .3, m: .25 * k, kb: 80, mag: 1, follow: 1, cols: ["#8fb97a", "#4a7a3a", "#c8e0a0"] }); ring(P.x, P.y, 10, 70, "#8fb97a", .4, 5); snd("swing-spear", { rate: .7 }) },
  scarab: (k, a) => { for (let i = -1; i <= 1; i++) { const b = a + i * .5; shoot({ x: P.x, y: P.y - 28, vx: Math.cos(b) * 380, vy: Math.sin(b) * 380, kind: "bolt", mine: true, mag: 1, mult: .9 * k, life: 2, r: 7, homing: 6, col: "#ffcf5a" }) } snd("key-summon", { rate: 1.4, vol: .5 }) },
  sandworm: (k, a, tx, ty) => { zone({ x: tx, y: ty, r: 90, life: 4, every: .35, m: .15 * k, pull: 130, mag: 1, cols: SAND, hit: e => inflict(e, e.boss ? "chill" : "freeze", .5) }); ring(tx, ty, 10, 90, "#c8963a", .5, 5); snd("sand-rumble") },
  dune9: (k, a, tx, ty, ta) => { const L = Math.min(220, dist(P.x, P.y, tx, ty)), x0 = P.x, y0 = P.y; smoke(x0, y0 - 20, "#3b3150", .5);
    moveEnt(P, Math.cos(ta) * L, Math.sin(ta) * L); P.iframes = Math.max(P.iframes, .35); GHOST.push({ x: x0, y: y0, z: 0, dir: P.dir, f: P.lastF, t: .4, col: "#8a5ad8" });
    blast(P.x, P.y, 70, 1.2 * k, ["#e0c8ff", "#8a5ad8", "#ffffff"], { kb: 60, hit: e => inflict(e, "hex", 4) }); snd("boss-teleport", { rate: 1.3, vol: .6 }) },
  pharaoh: (k, a) => { const L = 420, x0 = P.x, y0 = P.y - 26, ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < 24; i++) { const d = i / 24 * L; part({ x: x0 + ca * d, y: y0 + sa * d, life: .3, size: 10 - i * .2, col: i % 2 ? "#fff2c8" : "#ffcf5a", add: 1 }) } flash(.08, "#fff2c8"); snd("charge-release", { rate: 1.3 });
    for (const e of allFoes()) { if (e.dead) continue; const qx = e.x - x0, qy = e.y - (e.h || 40) / 2 - y0, al = qx * ca + qy * sa; if (al > 0 && al < L && Math.abs(-qx * sa + qy * ca) < 22 + (e.r || 16)) { dealDmg(e, 2.5 * k, { kb: 60, ang: a, stop: .03, mag: 1, cols: SAND }); inflict(e, "dazzle", 1.5) } } },
  volcano13: (k) => { const x = P.x, y = P.y; for (let i = 0; i < 3; i++) later(i * .18, () => { P.casting = 1; blast(x, y, 70 + 50 * i, 1.1 * k, FIRE, { glow: "rgba(255,120,50,.7)", kb: 80, hit: e => inflict(e, "burn", 3) }); P.casting = 0; snd("fireball-explode", { vol: .5 + .2 * i }) }) },
  dragon: (k) => { P.breath = .9; P.breathK = k; snd("fire-breath") },
  yeti: (k, a) => { const x0 = P.x, y0 = P.y; for (let i = 1; i <= 6; i++) later(i * .06, () => { const x = x0 + Math.cos(a) * 52 * i, y = y0 + Math.sin(a) * 40 * i; P.casting = 1; blast(x, y, 36, 1.1 * k, ICE, { glow: "rgba(180,230,255,.7)", kb: 30, hit: e => inflict(e, "freeze", e.boss ? 3 : 1.5) }); P.casting = 0;
    for (let j = 0; j < 4; j++) part({ x: x + rand(-10, 10), y, vy: -rand(120, 260), g: 600, life: .5, size: 6, col: pick(ICE) }); snd("ice-shatter", { vol: .4, rate: 1 + i * .08 }) }) },
  frost19: (k, a, tx, ty) => { zone({ x: tx, y: ty, r: 120, life: 5, every: .35, m: .15 * k, mag: 1, cols: ["#ffffff", "#bfe6ff", "#8fd0ff"], hit: e => inflict(e, e.boss ? "chill" : "freeze", .6) }); ring(tx, ty, 10, 120, "#bfe6ff", .5, 5); snd("ice-shatter", { rate: .7 }) },
  void: (k, a) => { const p = shoot({ x: P.x, y: P.y - 28, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, kind: "bolt", mine: true, mag: 1, mult: .5 * k, life: 3, r: 14, pierce: 99, col: "#8a5ad8" });
    p.move = (q, dt) => { if ((q.tk = (q.tk || 0) - dt) > 0) return; q.tk = .3; q.hits = new Set(); for (const e of near(q.x, q.y + 28, 110)) { if (!e.boss) { const d = Math.max(1, dist(q.x, q.y, e.x, e.y)); e.x += (q.x - e.x) / d * 18; e.y += (q.y + 28 - e.y) / d * 18 } inflict(e, "hex", 2) } }; snd("magic-cast", { rate: .6 }) },
  drain: (k) => { const e = allFoes().filter(f => !f.dead && dist(P.x, P.y, f.x, f.y) < 320).sort((p, q) => dist(P.x, P.y, p.x, p.y) - dist(P.x, P.y, q.x, q.y))[0]; if (!e) return;
    for (let i = 1; i <= 6; i++) later(i * .25, () => { if (e.dead || P.dead) return; bolt(e.x, e.y - (e.h || 40) / 2, P.x, P.y - 30, "#c58bff"); P.casting = 1; const d = dealDmg(e, .45 * k, { kb: 0, stop: 0, mag: 1, cols: ["#e0c8ff", "#8a5ad8"] }); P.casting = 0; const st = stats(); me.hp = Math.min(st.mhp, me.hp + d * .4) }); snd("magic-cast", { rate: .7 }) },
};
// Another player's swing, skill or ultimate (their side sent it with relay()): cosmetic only, at their position.
function peerFx(p, f) {
  if (!f || typeof f !== "object") return; const w = GEAR.weapons[p.eq && p.eq.weapon] || GEAR.weapons["wanderer-sword"], x = p.x, y = p.y - (p.z || 0) - 26, a = +f.a || 0;
  if (f.k === "sw" && /^gs-[a-z]+-[lhc]$/.test(f.n)) { if (FX.smear) FX.smear(f.n, x, y, a, clamp(+f.s || 2, 1, 4.5), !!f.fl); else slashFx(x, y, a, 70, 2.4, w.accent, .2, 11) }
  else if (f.k === "sk" || f.k === "ul") { const big = f.k === "ul"; ring(x, y, 8, big ? 200 : 90, w.accent, .45, big ? 7 : 5); glow(x, y, big ? 160 : 80, "rgba(255,255,255,.6)", .3); burst(x, y, big ? 30 : 14, ["#ffffff", w.accent], 260, .5, 5);
    fxPlay("charge-release", x, y, { ang: a, scale: big ? 3 : 2 }); popText(x, y - 60, (big ? w.ult : w.skill).n, w.accent, big) }
  else if (f.k === "sp" && SPELLS[f.id]) { const col = { fire: "#ff8a3a", frost: "#bfe6ff", storm: "#9fe3ff", shadow: "#8a5ad8", earth: "#ffcf5a" }[SPELLS[f.id].el]; ring(x, y, 8, 80, col, .4, 5); glow(x, y, 60, "rgba(255,255,255,.5)", .25); popText(x, y - 60, SPELLS[f.id].n, col, true) }
}
function updSkills(dt, st) { P.casting = 1; updSkillsBody(dt, st); P.casting = 0 }
function updSkillsBody(dt, st) {
  updZones(dt);
  if (P.spin > 0) { P.spinT -= dt; P.aim += dt * 18; if (P.spinT <= 0) { P.spinT = .12; slashFx(P.x, P.y - 26, P.aim, 76, 3.4, CLS[4].ac, .2, 14); snd("swing", { rate: .9, vol: .6 }); for (const e of allFoes()) if (!e.dead && dist(P.x, P.y, e.x, e.y) < 80 + (e.r || 16)) dealDmg(e, .7, { kb: 50, stop: .02, ultGain: 1 }) } }
  if (P.breath > 0) {
    const a = P.aim, hx = P.x + Math.cos(a) * 20, hy = P.y - 30 + Math.sin(a) * 20;
    for (let i = 0; i < 4; i++) { const b = a + rand(-.35, .35), v = rand(300, 480); part({ x: hx, y: hy, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: rand(.3, .45), size: rand(6, 12), col: pick(["#ffd27a", "#ff8a3a", "#ff5a3a", "#fff2c0"]), drag: 2, grow: 20, add: 1 }) }
    P.breathT = (P.breathT || 0) - dt;
    if (P.breathT <= 0) { P.breathT = .1; for (const e of allFoes()) { if (e.dead) continue; const d = dist(hx, hy, e.x, e.y - 20); if (d < 170 && Math.abs(angDiff(Math.atan2(e.y - 20 - hy, e.x - hx), a)) < .45) { dealDmg(e, .35 * (P.breathK || 1), { kb: 20, stop: 0, ultGain: .8, cols: ["#ffd27a", "#ff8a3a"] }); inflict(e, "burn", 2) } } }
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
        slashFx(e.x, e.y - 30, rand(0, 6.28), 50, 3.6, "#d8ccff", .25, 10); dealDmg(e, P.cuts.m || 2.2, { critBonus: 1, kb: 10, stop: .03, ultGain: 0, cols: P.cuts.cols }); if (P.cuts.bolt) bolt(P.x, P.y - 60, e.x, e.y - 30, "#9fe3ff"); snd("swing", { rate: 1.3 }) }
    }
  }
}
function useUlt(st) { P.castAt = T; P.casting = 1; ultBody(st); P.casting = 0 }
function ultBody(st) {
  P.ultUntil = T + 4.5; // ultimate hits on a boss get impact frames (dealDmg)
  const w = gear.weapon(), u = w.ult; me.ult = 0; hitstop(.45); flash(.5, w.accent); shake(.5); FX.zoom = .12; snd("ultimate", { vol: 1.2 });
  if (window.UI) UI.banner(u.n, w.accent); relay({ k: "ul", id: w.id });
  ring(P.x, P.y, 10, 220, w.accent, .6, 8); ring(P.x, P.y, 10, 160, "#ffffff", .5, 4); glow(P.x, P.y - 30, 200, lowFx() ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.8)", .5);
  const tx = P.mx ?? P.x, ty = P.my ?? P.y;
  if (w.type === "spear") fxPlay("ul-spear", tx, ty, { scale: 4 }); else fxPlay("ul-" + w.type, P.x, P.y - (w.type === "great" ? 60 : 26), { scale: 4 }); // v2 ultimate burst (ART-HERO)
  if (w.type === "sword") P.storm = 4;
  else if (w.type === "great") { P.fury = 8; burst(P.x, P.y - 30, 40, ["#ff5a4a", "#ffb0a0", "#ffffff"], 400, .7, 6) }
  else if (w.type === "spear") { FX.play("arrow-rain", tx, ty, { back: true }); HAZ.push({ kind: "rain", x: tx, y: ty, r: 160, life: 3.2, t: 0, tick: 0 }) }
  else { const list = allFoes().filter(e => !e.dead && dist(P.x, P.y, e.x, e.y) < 520).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y)).slice(0, 8); while (list.length && list.length < 8) list.push(...list.slice(0, 8 - list.length)); P.cuts = { t: .3, list } }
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
    if (h.kind === "wave") { h.r += h.sp * dt; if (!h.hit && ((bossHaz(h) && !h.low) || P.z < 10) && Math.abs(edist(h.x, h.y, P.x, P.y) - h.r) < h.w / 2 + 6 && (!h.arc || Math.abs(angDiff(Math.atan2(P.y - h.y, P.x - h.x), h.ang)) < h.arc)) { if (hurtPlayer(h.dmg, h, "area")) h.hit = true } }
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

/* ---------- Loot, items ---------- */
function dropLoot(x, y, gold) {
  const n = Math.min(12, Math.ceil(gold / 6));
  for (let i = 0; i < n; i++) LOOT.push({ x, y, z: 10, vx: rand(-120, 120), vy: rand(-90, 90), vz: rand(150, 260), kind: "coin", v: Math.ceil(gold / n), t: 0 });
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
      else { me.items[l.kind]++; popText(P.x, P.y - 70, "+1 " + ITEMS[l.kind].n, "#ffffff"); snd("chest", { vol: .6 }) }
    }
  }
}
function drawLoot() {
  for (const l of LOOT) {
    shadow(l.x, l.y, 5, .2); const y = Math.round(l.y - l.z - 6 + Math.sin(l.t * 6) * 1.5);
    if (l.kind === "coin") { const w = Math.abs(Math.cos(l.t * 6)) * 6 + 2; cx.fillStyle = "#a8701a"; cx.fillRect(Math.round(l.x - w / 2), y - 6, w, 12); cx.fillStyle = "#ffd86b"; cx.fillRect(Math.round(l.x - w / 2 + 1), y - 5, Math.max(1, w - 2), 10) }
    else drawItemIcon(l.kind, l.x - 12, y - 18, 24);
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
// The weapon arcs through the swing with a bright smear behind it (Moonshire-style readable attacks); a spear
// thrust slides straight out instead, a charged all-round swing turns a full circle.
const BLADE = { sword: [48, 4, "#e6eaf2"], great: [42, 5, "#c7ccd8", 12], spear: [56, 3, "#e6eaf2"], dagger: [20, 3, "#e6eaf2"] };
function drawSwing(wid) {
  const h = P.hit, type = (GEAR.weapons[wid] || gear.weapon()).type, bl = BLADE[type]; if (!h || !bl) return;
  const dur = P.atkDur || .16, k = clamp(1 - P.atkT / dur, 0, 1), e = 1 - (1 - k) ** 3, fin = P.fin, side = h.side || 1;
  const full = h.arc > 6.2, half = full ? Math.PI : Math.min(h.arc, 3.6) / 2;
  const a0 = h.thrust ? P.aim : P.aim - side * half, a = h.thrust ? P.aim : a0 + side * 2 * half * e;
  let px = P.handX ?? P.x + Math.cos(P.aim) * 6, py = P.handY ?? P.y - 26 - P.z;
  if (h.thrust) { const out = (Math.sin(k * Math.PI) * .8 + .2) * 18; px += Math.cos(a) * out; py += Math.sin(a) * out }
  if (FX.swing(wid, px, py, a)) return; // weapon sprite; the smear is the pixelfx sheet started by slashFx (js/fx.js)
  const L = bl[0] * (fin ? 1.2 : 1), S = Math.max(L * 1.35, fin ? 62 : 52), acc = wacc();
  if (!h.thrust) { // smear
    const t0 = a - side * Math.min(1.1, Math.abs(a - a0));
    cx.fillStyle = fin ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.3)"; cx.beginPath(); cx.arc(px, py, S, Math.min(t0, a), Math.max(t0, a)); cx.arc(px, py, S * .5, Math.max(t0, a), Math.min(t0, a), true); cx.fill();
    cx.fillStyle = acc + "88"; cx.beginPath(); cx.arc(px, py, S + 4, Math.min(a, a - side * .5), Math.max(a, a - side * .5)); cx.arc(px, py, S * .7, Math.max(a, a - side * .5), Math.min(a, a - side * .5), true); cx.fill();
  }
  cx.save(); cx.translate(Math.round(px), Math.round(py)); cx.rotate(a);
  cx.fillStyle = "#1a1230"; cx.fillRect(4, -bl[1] / 2 - 1, L - 2, bl[1] + 2);
  cx.fillStyle = "#6b4423"; cx.fillRect(0, -1, 8, 3); cx.fillStyle = "#c9a227"; cx.fillRect(7, -bl[1] / 2 - 2, 2, bl[1] + 4);
  cx.fillStyle = bl[2]; cx.fillRect(9, -bl[1] / 2, L - 8, bl[1]); cx.fillStyle = "#ffffff"; cx.fillRect(9, -bl[1] / 2, L - 10, 1);
  if (bl[3]) { cx.fillStyle = "#1a1230"; cx.fillRect(L - bl[3] - 1, -bl[3] / 2 - 1, bl[3] + 2, bl[3] + 2); cx.fillStyle = bl[2]; cx.fillRect(L - bl[3], -bl[3] / 2, bl[3], bl[3]); cx.fillStyle = "#ffffff"; cx.fillRect(L - bl[3], -bl[3] / 2, bl[3], 2) }
  cx.fillStyle = acc; cx.fillRect(L - 4, -1, 3, 2);
  cx.restore();
}
/* ---------- Hero drawing: atlas made by tools/hero/build_gear.py (assets/sprites/hero.png + hero.json) ----------
   The hero is base body + legs + chest + helm overlays + the weapon at the hand. Each overlay sits on the frame's own
   anchors (anc: head x, head top, neck y, hip y, found from the sprite). Until the armour art lands, an overlay is the
   base's cloth pixels in that body band recoloured to the set's ramp (GEAR.sets[set].ramp); the Wanderer set is the
   base look itself. */
const HERO = { j: null, im: null, tint: {}, layer: {}, arm: null, armIm: null };
// Loads a json + image atlas and calls done(json, image); a failed fetch or image is retried once after 2 s.
function loadAtlas(url, done, tries = 1) {
  const again = () => { if (tries > 0) setTimeout(() => loadAtlas(url, done, tries - 1), 2000) };
  fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json() }).then(j => { const im = new Image(); im.onload = () => done(j, im); im.onerror = again; im.src = j.file }).catch(again);
}
loadAtlas("assets/sprites/hero.json", (j, im) => { HERO.j = j; HERO.im = im });
// Armour art (tools/hero/build_armour.py): per set, slot and view a piece placed on the idle frame; each frame moves it
// by its own anchors against the idle ones (helm: head, chest: neck, legs: hips). Sets without art use heroLayer.
loadAtlas("assets/sprites/armor.json", (j, im) => { HERO.arm = j; HERO.armIm = im });
function drawArmour(g, set, slot, A, i, name, ax, ay) {
  const view = name.endsWith("-up") ? "up" : name.endsWith("-right") ? "right" : "down", S = HERO.arm && HERO.arm.sets[set], pc = S && S[slot] && S[slot][view];
  if (!pc || name.startsWith("death")) return false;
  const a = A.anc[i], rf = HERO.arm.ref[view], k = slot === "helm" ? 1 : slot === "chest" ? 2 : 3, dx = a[0] - rf[0], dy = a[k] - rf[k];
  g.drawImage(HERO.armIm, pc.r[0], pc.r[1], pc.r[2], pc.r[3], ax + pc.o[0] + dx, ay + pc.o[1] + dy, pc.r[2], pc.r[3]); return true;
}
function heroTint(col) { // flat-colour silhouette of the atlas, for dash ghosts
  if (!HERO.tint[col]) { const w = document.createElement("canvas"); w.width = HERO.im.width; w.height = HERO.im.height; const g = w.getContext("2d"); g.drawImage(HERO.im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, w.width, w.height); HERO.tint[col] = w }
  return HERO.tint[col];
}
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// Cloak dye (me.eq.dye, gear.dyes): the atlas with the 4 crimson cloak shades swapped to the dye's hue, built once per dye.
// Each shade keeps its lightness and saturation relative to the mid shade, so the cloak's shading survives.
const CAPE = ["#511f2d", "#7d2335", "#9a3242", "#b84a4a"];
function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l] }
function rgbOfHsl([h, s, l]) { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(h / 60) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k]; return [r, g, b].map(v => Math.round((v + m) * 255)) }
function heroDyed(id) {
  if (!id || id === "wanderer" || !HERO.im) return HERO.im;
  HERO.dye = HERO.dye || {}; if (HERO.dye[id]) return HERO.dye[id];
  const d = GEAR.DYES.find(x => x.id === id); if (!d) return HERO.im;
  const im = HERO.im; if (!HERO.px) { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); HERO.px = g.getImageData(0, 0, im.width, im.height) }
  const cape = HERO.j.palette.capeRamp || CAPE; // v2 atlas: its own cloak ramp (ART-HERO)
  const [dh, ds, dl] = hsl(rgbOf(d.col)), [, ms, ml] = hsl(rgbOf(cape[Math.floor(cape.length / 2)])), map = {};
  for (const c of cape) { const [, s0, l0] = hsl(rgbOf(c)); map[rgbOf(c).join()] = rgbOfHsl([dh, clamp(ds * s0 / ms, 0, 1), clamp(dl * l0 / ml, .05, .92)]) }
  const out = new ImageData(new Uint8ClampedArray(HERO.px.data), im.width, im.height), p = out.data;
  for (let i = 0; i < p.length; i += 4) { const t = p[i + 3] && map[p[i] + "," + p[i + 1] + "," + p[i + 2]]; if (t) { p[i] = t[0]; p[i + 1] = t[1]; p[i + 2] = t[2] } }
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").putImageData(out, 0, 0); return HERO.dye[id] = c;
}
// The recoloured overlay for one armour piece over the whole atlas (built once per piece, then cached).
function heroLayer(set, slot) {
  const key = set + ":" + slot; if (key in HERO.layer) return HERO.layer[key];
  const j = HERO.j, im = HERO.im, S = GEAR.sets[set]; if (!S || set === "wanderer" || !j.grey) return HERO.layer[key] = null;
  if (!HERO.px) { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); HERO.px = g.getImageData(0, 0, im.width, im.height) }
  const W = im.width, src = HERO.px.data, out = new ImageData(W, im.height), d = out.data;
  const [r0, r1, r2] = S.ramp.map(rgbOf), mix = (p, q, t) => p.map((v, i) => Math.round(v + (q[i] - v) * t));
  const tones = [r0.map(v => Math.round(v * .7)), r0, mix(r0, r1, .5), r1, mix(r1, r2, .6)]; // darkest grey to lightest
  const shade = new Map(), byLum = l => l.map(rgbOf).sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]);
  const put = l => byLum(l).forEach((c, i, all) => shade.set(c.join(), tones[Math.round(i / Math.max(1, all.length - 1) * 4)]));
  put(j.grey); if (slot === "legs") put(j.brown); // boots too
  for (const A of Object.values(j.anims)) if (!A.alias) A.rects.forEach((r, i) => {
    const [, , neck, hip] = A.anc[i], y0 = slot === "helm" ? 0 : slot === "chest" ? neck : hip, y1 = slot === "helm" ? neck : slot === "chest" ? hip : r[3];
    for (let y = y0; y < y1; y++) for (let x = 0; x < r[2]; x++) {
      const p = ((r[1] + y) * W + r[0] + x) * 4; if (!src[p + 3]) continue;
      const t = shade.get(src[p] + "," + src[p + 1] + "," + src[p + 2]); if (!t) continue;
      d[p] = t[0]; d[p + 1] = t[1]; d[p + 2] = t[2]; d[p + 3] = 255;
    }
  });
  const c = document.createElement("canvas"); c.width = W; c.height = im.height; c.getContext("2d").putImageData(out, 0, 0);
  return HERO.layer[key] = c;
}
const faceOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * .9 ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
// Animation for a facing: its own down/up art if the sheet has it, else the side art mirrored toward the aim, else idle.
function heroAnim(base, d) {
  const A = HERO.j.anims, k = ["down", "up", "right", "right"][d];
  if (A[base + "-" + k]) return { a: base + "-" + k, flip: d === 2 };
  if (A[base + "-right"]) return { a: base + "-right", flip: d === 2 || d < 2 && Math.cos(P.aim) < 0 };
  if (A[base + "-down"]) return { a: base + "-down", flip: false };
  if (A[base]) return { a: base, flip: false };
  return { a: "idle-" + k, flip: d === 2 };
}
const heroLoop = a => { const A = HERO.j.anims[a]; return A ? Math.floor(T * 1000 / A.ms) % A.frames : 0 };
const heroProg = (a, k) => { const A = HERO.j.anims[a]; return A ? Math.min(A.frames - 1, Math.max(0, Math.floor(k * A.frames))) : 0 };
// One-shot poses (drink, pickup, levelup, hurt) play over idle and run.
function heroPose(n, dur) { P.pose = { n, at: T, dur } }
// Picks the frame for the hero's current state. wpn: draw the weapon in hand.
function heroFrame() {
  const age = k => T - (P[k] ?? -9), f = (b, d, i, wpn) => { const r = heroAnim(b, d); r.i = i ?? heroLoop(r.a); r.wpn = wpn; return r };
  const pr = (b, d, k, wpn) => { const r = heroAnim(b, d); r.i = heroProg(r.a, k); r.wpn = wpn; return r };
  const d = P.spin > 0 || P.cuts ? faceOf(Math.cos(P.aim), Math.sin(P.aim)) : P.dir;
  if (P.dead) return pr("death", 0, age("deadAt") / .78);
  if (age("rollAt") < DASH.t + .04) return pr("dash", faceOf(P.dashV[0], P.dashV[1]), age("rollAt") / (DASH.t + .04), 1);
  const ps = P.pose; if (ps && T - ps.at < ps.dur && (ps.n === "hurt" || !P.mv)) return pr(ps.n, d, (T - ps.at) / ps.dur, ps.n === "hurt");
  if (P.wyrm || P.z > 0 || P.hop) return f("jump", d, P.plunge || P.wyrm && P.vz < 0 ? 3 : age("jumpAt") < .05 ? 0 : P.vz > 150 ? 1 : P.vz > -60 ? 2 : 3, 1);
  if (age("landAt") < .1) return f("jump", d, 4, 1);
  if (P.spin > 0 || P.cuts) return f("attack", d, 1);
  // v2 moveset art (ART-HERO, hero.json): atk-<type><n> is wind 2, strike 2, recover 2 frames; chg-/rel-<type> charge
  // hold and charged release. Drawn facing right; heroAnim mirrors it toward the aim. Old atlases use attack/charge.
  const mt = HERO.j.anims["atk-" + wtype() + "1-right"] ? wtype() : null, step = () => "atk-" + mt + (P.fin ? 3 : P.combo % 3 + 1);
  if (P.windT > 0) return mt ? f(step(), d, P.windT > .06 ? 0 : 1, 1) : f("charge", d, 0, 1); // melee wind-up
  const sw = (P.atkDur || .16) + .06; if (age("swingAt") < sw) {
    if (!mt) return pr("attack", d, age("swingAt") / sw);
    const k = age("swingAt") / sw; if (P.chgLv > 0) return pr("rel-" + mt, d, k);
    const r = f(step(), d, Math.min(5, 2 + Math.floor(k * 4))); return r;
  }
  if (mt && P.chgOn) return f("chg-" + mt, d, Math.floor(T * 6) % 2, 1);
  if (P.breath > 0) return f("cast", d, 2);
  if (P.fireCh >= 0 || P.bowCh >= 0 || P.chgOn) return f("charge", d, Math.floor(T * 6) % 2, 1);
  if (age("relAt") < .15) return f("charge", d, 1, 1);
  if (age("castAt") < .3) return pr("cast", d, age("castAt") / .3, 1);
  if (P.counter > 1) return f("guard", d, 1, 1);
  if (P.parryT > 0) return pr("guard", d, (.2 - P.parryT) / .2, 1);
  if (P.mv) return f("run", d, undefined, 1);
  return f("idle", d, undefined, 1);
}
// Draws frame fr ({ a, i, flip, wpn }) with the feet at (x, y), s screen px per art pixel. w: weapon id (or an old
// class weapon key), o.eq: the equipment to show (armour overlays; none = the base look). Returns the hand position,
// or null if not loaded.
function drawHero(g, x, y, s, fr, w, ac, o = {}) {
  if (!HERO.im) return null;
  const j = HERO.j, A = j.anims[fr.a] || j.anims["idle-down"], i = Math.min(fr.i || 0, A.frames - 1), r = A.rects[i], h = A.hand[i], fl = fr.flip ? -1 : 1, sq = o.sq || 0, back = fr.a.endsWith("-up") || /^(idle|run|walk)-right/.test(fr.a); // side idle/run: the weapon goes behind the body so the hood and face show
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s * fl * (1 + sq), s * (1 - sq));
  const wp = () => { if (!fr.wpn || !w || o.tint) return; if (FX.inHand(g, w, h[0] - j.anchor[0], h[1] - j.anchor[1], fr.a.startsWith("guard"))) return; const ol = j.palette.outline, k = (GEAR.weapons[w] || {}).type || w, key = { great: "axe" }[k] || k;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawWpn((c, px, py, ww, hh) => { g.fillStyle = ol; g.fillRect(px + dx, py + dy, ww, hh) }, key, ac, h[0] - j.anchor[0], h[1] - j.anchor[1], 3);
    drawWpn((c, px, py, ww, hh) => { g.fillStyle = c; g.fillRect(px, py, ww, hh) }, key, ac, h[0] - j.anchor[0], h[1] - j.anchor[1], 3) };
  if (back) wp();
  const ax = -j.anchor[0], ay = -j.anchor[1];
  g.drawImage(o.tint ? heroTint(o.tint) : heroDyed(o.eq && o.eq.dye), r[0], r[1], r[2], r[3], ax, ay, r[2], r[3]);
  if (o.eq && !o.tint) for (const slot of ["legs", "chest", "helm"]) {
    const it = GEAR.armor[o.eq[slot]]; if (!it || drawArmour(g, it.set, slot, A, i, fr.a, ax, ay)) continue;
    const L = heroLayer(it.set, slot); if (L) g.drawImage(L, r[0], r[1], r[2], r[3], ax, ay, r[2], r[3]);
  }
  if (!back) wp();
  g.restore();
  return [x + (h[0] - j.anchor[0]) * s * fl, y + (h[1] - j.anchor[1]) * s];
}
// Charge build-up (v2: every weapon shows it clearly). k: 0 at the start of the hold, 1 at full. The blade glows along its
// length and brightens toward white, motes stream into it, an aura grows under the feet, and at full the hero pulses
// white with a glint at the tip. Two pips under the hero show the stored level. The pose (crouch and lean back) is in
// drawPlayer, the rising hum in chargeHum, the full-charge flash in chargeUp.
const chgK = () => P.held && P.chgOn ? clamp(P.chgT / CHG.full, 0, 1) : P.chg / 2;
function bladeLine() { // the held weapon's blade as [x0, y0, x1, y1]: tilted up and forward from the hand, as FX.inHand draws it
  const hx = P.handX ?? P.x, hy = P.handY ?? P.y - 28, fl = P.lastF && P.lastF.flip ? -1 : 1, bl = BLADE[wtype()] || BLADE.sword, L = bl[0] * (wtype() === "sword" ? 1.4 : 1.1);
  const a = -Math.PI / 2 + .4 * fl; return [hx, hy, hx + Math.cos(a) * L, hy + Math.sin(a) * L];
}
function drawCharge() {
  const lv = P.chg, k = chgK(), acc = wacc(), full = lv > 1, [x0, y0, x1, y1] = bladeLine(), pulse = .5 + .5 * Math.sin(T * (full ? 24 : 10 + 10 * k));
  cx.save(); cx.globalCompositeOperation = "lighter"; cx.lineCap = "round";
  // aura on the ground
  cx.globalAlpha = .18 + .3 * k; cx.fillStyle = full ? "#ffffff" : acc; cx.beginPath(); cx.ellipse(P.x, P.y, 14 + 16 * k + pulse * 3, (14 + 16 * k) * .45, 0, 0, 6.283); cx.fill();
  // blade glow: a wide accent band, then a white core that grows with the charge
  cx.globalAlpha = .25 + .45 * k; cx.strokeStyle = acc; cx.lineWidth = 4 + 8 * k + pulse * 2; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
  cx.globalAlpha = .2 + .7 * k; cx.strokeStyle = full ? "#ffffff" : "#fff2d0"; cx.lineWidth = 1 + 3 * k; cx.beginPath(); cx.moveTo(x0 + (x1 - x0) * (1 - k) * .6, y0 + (y1 - y0) * (1 - k) * .6); cx.lineTo(x1, y1); cx.stroke();
  if (full) { const r = 6 + pulse * 6; cx.globalAlpha = .9; cx.fillStyle = "#ffffff"; cx.fillRect(x1 - r, y1 - 1, r * 2, 2); cx.fillRect(x1 - 1, y1 - r, 2, r * 2) } // tip glint
  cx.restore();
  const x = Math.round(P.x) - 9, y = Math.round(P.y) + 8, kk = P.held ? clamp((P.chgT - (lv ? CHG.half : 0)) / (CHG.half), 0, 1) : 0;
  for (let i = 0; i < 2; i++) {
    cx.fillStyle = "#1a1230"; cx.fillRect(x + i * 10, y, 8, 5); cx.fillStyle = "rgba(255,255,255,.25)"; cx.fillRect(x + 1 + i * 10, y + 1, 6, 3);
    cx.fillStyle = full ? "#ffffff" : "#ffe27a"; const fw = i < lv ? 6 : i === lv ? Math.floor(6 * kk) : 0; if (fw) cx.fillRect(x + 1 + i * 10, y + 1, fw, 3);
  }
}
// Motes drawn into the blade while charging (more and faster as it fills), called each frame from meleeInput.
function chargeMotes(dt) {
  const k = chgK(); if (lowFx() || Math.random() > dt * (10 + 40 * k)) return;
  const [x0, y0, x1, y1] = bladeLine(), t = Math.random(), bx = lerp(x0, x1, t), by = lerp(y0, y1, t), b = rand(0, 6.283), r = 30 + 20 * (1 - k);
  part({ x: bx + Math.cos(b) * r, y: by + Math.sin(b) * r, vx: -Math.cos(b) * r * 4, vy: -Math.sin(b) * r * 4, life: .25, size: k > .9 ? 3 : 2, col: k > .9 ? "#ffffff" : pick([wacc(), "#fff2d0"]), add: 1 });
}
// A rising hum while a charge builds (Web Audio, at the game's sfx volume); k < 0 fades it out.
const HUM = {};
function chargeHum(k) {
  try {
    if (k < 0) { if (HUM.o) { const t = HUM.c.currentTime, f = HUM.f, g = HUM.g; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .03); HUM.o.forEach(o => o.stop(t + .25)); HUM.o[0].onended = () => { f.disconnect(); g.disconnect() }; HUM.o = null } return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!HUM.c) HUM.c = new AC(); const c = HUM.c, t = c.currentTime; if (c.state === "suspended") c.resume(); // Safari starts it suspended
    if (!HUM.o) {
      const f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.Q.value = 6; g.gain.value = 0; f.connect(g); g.connect(c.destination);
      HUM.o = ["sawtooth", "triangle"].map((ty, i) => { const o = c.createOscillator(); o.type = ty; o.detune.value = i ? 702 : 0; o.connect(f); o.start(); return o }); HUM.f = f; HUM.g = g;
    }
    const v = window.AUDIO && AUDIO.volumes ? AUDIO.volumes.master * AUDIO.volumes.sfx : .6;
    HUM.o.forEach(o => o.frequency.setTargetAtTime(90 + 260 * k * k + (k >= 1 ? 30 * Math.sin(T * 30) : 0), t, .04));
    HUM.f.frequency.setTargetAtTime(300 + 2600 * k, t, .05); HUM.g.gain.cancelScheduledValues(t); HUM.g.gain.setTargetAtTime(.035 * v * (.35 + .65 * k), t, .05);
    HUM.g.gain.setTargetAtTime(0, t + .15, .05); // fades by itself unless the next frame calls again (pause, hidden tab, menus)
  } catch (e) { }
}
// Stamina bar under the hero: shows while not full (fades in), red and pulsing while exhausted, shakes on a refused dash.
function drawStamina() {
  if (!STA.on) return;
  const mx = P.staMax || STA.max, f = clamp(P.sta / mx, 0, 1), deny = T - P.staDeny < .3;
  P.staVis = clamp((P.staVis || 0) + (f < 1 || deny ? .12 : -.04), 0, 1); if (P.staVis <= 0) return;
  const w = 44, x = Math.round(P.x - w / 2 + (deny ? Math.sin(T * 90) * 2 : 0)), y = Math.round(P.y) + 16;
  cx.globalAlpha = P.staVis; cx.fillStyle = "#0f0a1e"; cx.fillRect(x - 1, y - 1, w + 2, 6);
  P.staGhost = Math.max(f, (P.staGhost || 0) - .01); cx.fillStyle = "#6a5a3a"; cx.fillRect(x, y, Math.round(w * P.staGhost), 4);
  cx.fillStyle = P.staOut ? (Math.sin(T * 14) > 0 ? "#ff6a4a" : "#a83a2a") : deny ? "#ff6a4a" : "#d8c25a"; cx.fillRect(x, y, Math.round(w * f), 4);
  if (P.sta < 0) { cx.fillStyle = "#a83a2a"; cx.fillRect(x, y + 5, Math.round(w * -P.sta / mx), 2) } // debt below zero
  cx.globalAlpha = 1;
}
function drawPlayer() {
  if (!HERO.im) return;
  const eq = gear.eq(), w = eq.weapon, fr = heroFrame();
  const S = heroPx();
  for (const g of GHOST) if (g.f) { cx.globalAlpha = g.t / .24 * .5; drawHero(cx, g.x, g.y - g.z, S, g.f, w, null, { tint: g.col || wacc() }) }
  cx.globalAlpha = 1; P.lastF = fr;
  shadow(P.x, P.y, 13 * (1 - Math.min(.5, P.z / 120)), .3);
  if (P.fury > 0) { glow(P.x, P.y - 30, 50, "rgba(255,80,60,.35)", .05) }
  const blink = P.iframes > 0 && P.dash <= 0 && !P.cuts && !P.dead && Math.floor(T * 20) % 2 === 0;
  if (blink) cx.globalAlpha = .45;
  const ck = P.chgOn || P.chg ? chgK() : 0; // charging pose: lean back from the aim and crouch as it fills
  const lean = P.atkT > 0 ? [Math.cos(P.aim) * 3, Math.sin(P.aim) * 2] : ck ? [-Math.cos(P.aim) * 3 * ck, 0] : [0, 0];
  const swing = P.atkT > 0, hand = drawHero(cx, P.x + lean[0], P.y - P.z + lean[1], S, fr, swing ? null : w, wacc(), { sq: P.sq + (P.z > 0 ? -.08 : 0) + ck * .07, eq });
  if (P.chg > 1 && !swing && !P.dead) { cx.globalAlpha = .18 + .14 * Math.sin(T * 24); drawHero(cx, P.x + lean[0], P.y - P.z + lean[1], S, fr, null, null, { tint: "#ffffff", sq: P.sq + ck * .07 }) } // full charge: a white pulse
  cx.globalAlpha = 1;
  if (P.dead) return;
  [P.handX, P.handY] = hand;
  if (swing) drawSwing(w);
  if (P.chg || P.chgOn) drawCharge();
  drawStamina();
  if (P.parryT > 0) { cx.strokeStyle = "rgba(255,246,216,.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(P.x, P.y - 28 - P.z, 26, 0, 6.283); cx.stroke() }
  if (P.fireCh >= 0) { const r = 6 + P.fireCh * 10, hx = P.x + Math.cos(P.aim) * 24, hy = P.y - 30 - P.z + Math.sin(P.aim) * 24; glow(hx, hy, r * 3, "rgba(255,170,80,.5)", .03); cx.fillStyle = "#ff8a3a"; cx.fillRect(hx - r, hy - r, r * 2, r * 2); cx.fillStyle = "#fff2c0"; cx.fillRect(hx - r / 2, hy - r / 2, r, r) }
  drawKeys();
  if (P.storm > 0) for (let i = 0; i < 8; i++) { const b = T * 6 + i * .785, x = P.x + Math.cos(b) * 92, y = P.y - 26 + Math.sin(b) * 58; cx.save(); cx.translate(x, y); cx.rotate(b + 1.57); cx.fillStyle = "#e6f2ff"; cx.fillRect(-2, -14, 4, 22); cx.fillStyle = wacc(); cx.fillRect(-4, 6, 8, 3); cx.restore() }
}
