/* Eternal Realms foes and places: province enemies in camps and roaming packs, the sixteen bosses, Aurelia's buildings,
   the outposts, NPCs, signs and chests. Uses js/engine.js, world/surfaces.js (WG) and js/game.js. */
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- Enemies ---------- */
// Base numbers are level 1; a foe's level (its camp's: the nearest boss of its province) scales them (foeScale).
// xp: base experience (RPG reads e.xp); prov: home province. ai: how it fights (foeAI).
const EDEF = {
  // Whisperleaf Meadows (Lv 1-5)
  slime: { n: "Slime", hp: 40, atk: 10, sp: 70, r: 17, h: 30, gold: 4, xp: 6, ai: "hop", col: "#86d49a", col2: "#4e9a6a", prov: "g" },
  sproutling: { n: "Sproutling", hp: 34, atk: 9, sp: 62, r: 14, h: 38, gold: 5, xp: 6, ai: "shoot", proj: "seed", col: "#d77a96", col2: "#f2e6d0", prov: "g" },
  bramblehog: { n: "Bramble Hog", hp: 50, atk: 12, sp: 80, r: 18, h: 28, gold: 5, xp: 8, ai: "charge", col: "#7a5a44", col2: "#9ab86a", prov: "g" },
  mossback: { n: "Mossback Beetle", hp: 90, atk: 14, sp: 45, r: 22, h: 34, gold: 7, xp: 12, ai: "slam", col: "#3d5a3a", col2: "#a8c878", prov: "g" },
  wispmoth: { n: "Wisp Moth", hp: 28, atk: 9, sp: 110, r: 14, h: 44, gold: 4, xp: 7, ai: "swoop", float: 1, col: "#c8b8e8", col2: "#8affd0", prov: "g" },
  poacher: { n: "Hollow Poacher", hp: 46, atk: 13, sp: 70, r: 15, h: 52, gold: 8, xp: 10, ai: "aim", col: "#6a5a4a", col2: "#c8a06a", prov: "g" },
  // Sunscar Dunes (Lv 6-10)
  scorpion: { n: "Scorpion", hp: 56, atk: 13, sp: 88, r: 19, h: 30, gold: 7, xp: 9, ai: "charge", col: "#e0a060", col2: "#8a4a3a", prov: "d" },
  cactling: { n: "Cactling", hp: 62, atk: 11, sp: 46, r: 16, h: 42, gold: 6, xp: 9, ai: "spike", col: "#7ab87a", col2: "#f0c8d8", prov: "d" },
  sandlurker: { n: "Sand Lurker", hp: 54, atk: 14, sp: 150, r: 18, h: 30, gold: 7, xp: 11, ai: "burrow", col: "#b08a5a", col2: "#5a3a2a", prov: "d" },
  vulture: { n: "Dune Vulture", hp: 40, atk: 12, sp: 120, r: 16, h: 46, gold: 6, xp: 9, ai: "swoop", float: 1, col: "#5a4038", col2: "#d8c0a0", prov: "d" },
  tombhusk: { n: "Tomb Husk", hp: 80, atk: 15, sp: 52, r: 16, h: 54, gold: 8, xp: 12, ai: "melee", col: "#c8b48a", col2: "#5a4a3a", prov: "d" },
  suncultist: { n: "Sun Cultist", hp: 44, atk: 10, sp: 66, r: 15, h: 52, gold: 9, xp: 13, ai: "heal", col: "#d8a83a", col2: "#8a2a2a", prov: "d" },
  // Ashfall Volcano (Lv 11-15)
  skeleton: { n: "Skeleton", hp: 46, atk: 12, sp: 74, r: 15, h: 54, gold: 6, xp: 9, ai: "melee", col: "#efe6d6", col2: "#8a7a8c", prov: "v" },
  emberimp: { n: "Ember Imp", hp: 32, atk: 11, sp: 85, r: 13, h: 40, gold: 5, xp: 8, ai: "lob", float: 1, col: "#ff8a5a", col2: "#a83a4a", prov: "v" },
  cinderhound: { n: "Cinder Hound", hp: 48, atk: 13, sp: 130, r: 19, h: 34, gold: 6, xp: 9, ai: "lunge", col: "#3a2a2a", col2: "#ff7a3a", prov: "v" },
  ashbomber: { n: "Ash Bomber", hp: 30, atk: 22, sp: 120, r: 14, h: 32, gold: 5, xp: 8, ai: "bomb", col: "#4a3a3a", col2: "#ffb347", prov: "v" },
  obsidianbrute: { n: "Obsidian Brute", hp: 120, atk: 17, sp: 42, r: 24, h: 62, gold: 10, xp: 15, ai: "slam", col: "#1e1b23", col2: "#f08a2a", prov: "v" },
  flamecaller: { n: "Flamecaller", hp: 44, atk: 14, sp: 64, r: 15, h: 54, gold: 9, xp: 12, ai: "aim", bolt: "fire", col: "#5a1e1e", col2: "#ffb347", prov: "v" },
  // Frostpeak Highlands (Lv 16-20)
  frostwolf: { n: "Frost Wolf", hp: 52, atk: 13, sp: 125, r: 19, h: 36, gold: 6, xp: 9, ai: "lunge", col: "#d8e8f4", col2: "#7c94b8", prov: "s" },
  icesprite: { n: "Ice Sprite", hp: 36, atk: 11, sp: 70, r: 14, h: 50, gold: 6, xp: 8, ai: "shoot", proj: "ice", float: 1, col: "#bfe6ff", col2: "#6aa8e0", prov: "s" },
  rimebat: { n: "Rime Bat", hp: 30, atk: 11, sp: 130, r: 13, h: 40, gold: 5, xp: 8, ai: "swoop", float: 1, col: "#2a3448", col2: "#9fd8ff", prov: "s" },
  revenant: { n: "Frost Revenant", hp: 70, atk: 15, sp: 64, r: 16, h: 58, gold: 9, xp: 13, ai: "melee", col: "#8aa0b8", col2: "#c58bff", prov: "s" },
  golemite: { n: "Rime Golemite", hp: 110, atk: 16, sp: 40, r: 22, h: 50, gold: 10, xp: 14, ai: "slam", col: "#6a8aa8", col2: "#dff4ff", prov: "s" },
  snowlurker: { n: "Snow Lurker", hp: 56, atk: 14, sp: 150, r: 18, h: 30, gold: 8, xp: 11, ai: "burrow", col: "#cbd3dc", col2: "#4a5a6e", prov: "s" }
};
const POOL = { g: ["slime", "sproutling", "bramblehog", "mossback", "wispmoth", "poacher"], d: ["scorpion", "cactling", "sandlurker", "vulture", "tombhusk", "suncultist"], v: ["skeleton", "emberimp", "cinderhound", "ashbomber", "obsidianbrute", "flamecaller"], s: ["frostwolf", "icesprite", "rimebat", "revenant", "golemite", "snowlurker"] };
const PACKTYPE = { g: ["bramblehog", "wispmoth"], d: ["vulture", "scorpion"], v: ["cinderhound", "emberimp"], s: ["frostwolf", "rimebat"] };
const foeScale = lv => ({ hp: 1 + .3 * (lv - 1), atk: 1 + .15 * (lv - 1), xp: 1 + .35 * (lv - 1), gold: 1 + .12 * (lv - 1) });
let FOES = [];
function makeFoe(type, x, y, lv) {
  const d = EDEF[type], k = foeScale(lv || 1), hp = Math.round(d.hp * k.hp);
  const e = { type, d, lv: lv || 1, prov: d.prov, x, y, hp, mhp: hp, atk: Math.round(d.atk * k.atk), r: d.r, h: d.h, hw: d.r * .6, hh: 8, st: "idle", t: rand(0, 2), cd: rand(1, 2.5), face: 1, flash: 0, kx: 0, ky: 0, frozen: 0, burn: 0, stagger: 0, z: 0, vz: 0, dead: false, anim: 0, wa: rand(0, 6.28), gold: Math.round(d.gold * k.gold), xp: Math.round((d.xp || 6) * k.xp), ore: d.prov ? "ore-" + d.prov : null };
  e.onParry = perfect => foeParried(e, perfect); return e;
}

/* ---------- Camps and packs (WG.CAMPS, WG.PACKS) ----------
   A camp wakes (spawns its foes) when the hero comes within 1500 px and sleeps (removes them) past 2600 px. Wiped out, it
   comes back 2 minutes later. A pack walks to and fro between two camps; its foes follow it until they spot the hero.
   Foes more than 1400 px from the hero stand still (no AI). Everything here is local to each game. */
const CAMP_WAKE = 1500, CAMP_SLEEP = 2600, CAMP_BACK = 120, FOE_AWAKE = 1400, LEASH = 1000;
const CAMPST = WG.CAMPS.map(c => ({ c, foes: [], alive: c.n, back: 0, kind: "camp" })).concat(WG.PACKS.map(p => ({ c: Object.assign({ x: p.a[0], y: p.a[1] }, p), foes: [], alive: p.n, back: 0, kind: "pack" })));
function packPos(s) { const p = s.c, L = dist(p.a[0], p.a[1], p.b[0], p.b[1]), u = (T * 55 / L + (p.seed % 97) / 97 * 2) % 2, k = u < 1 ? u : 2 - u; return [lerp(p.a[0], p.b[0], k), lerp(p.a[1], p.b[1], k)] }
function campTypes(s) {
  const c = s.c, r = seeded(c.seed % 2147483646 + 1);
  if (s.kind === "pack") { const t = PACKTYPE[c.reg][Math.floor(r() * 2)]; return Array(c.n).fill(t) }
  const pool = POOL[c.reg], a = pool[Math.floor(r() * pool.length)], b = pool[Math.floor(r() * pool.length)];
  return Array.from({ length: c.n }, (_, i) => i < Math.ceil(c.n / 2) ? a : b);
}
function campWake(s) {
  const [x, y] = s.kind === "pack" ? packPos(s) : [s.c.x, s.c.y], types = campTypes(s);
  for (let i = 0; i < s.alive; i++) {
    const a = i / s.alive * 6.283 + (s.c.seed % 7), rr = s.kind === "pack" ? 40 : 70 + (i % 2) * 40;
    let fx = x + Math.cos(a) * rr, fy = y + Math.sin(a) * rr * .7; if (boxHits(fx, fy, 12, 8)) { fx = x; fy = y }
    const e = makeFoe(types[i], fx, fy, s.c.lv); e.camp = s.c.id; e.home = s; e.ox = fx - x; e.oy = fy - y; s.foes.push(e); FOES.push(e);
  }
}
function campSleep(s) { const keep = new Set(s.foes); FOES = FOES.filter(e => !keep.has(e)); s.alive = s.foes.filter(e => !e.dead).length; s.foes = []; if (!s.alive) s.back = Math.max(s.back, T + CAMP_BACK) }
function updCamps(dt) {
  updCamps.t = (updCamps.t || 0) - dt; if (updCamps.t > 0) return; updCamps.t = .5;
  for (const s of CAMPST) {
    const [x, y] = s.kind === "pack" ? packPos(s) : [s.c.x, s.c.y], d = dist(x, y, P.x, P.y);
    if (s.foes.length) { if (d > CAMP_SLEEP && s.foes.every(e => e.dead || dist(e.x, e.y, P.x, P.y) > CAMP_SLEEP - 400)) campSleep(s); continue }
    if (!s.alive && T >= s.back && s.back) { s.alive = s.c.n; s.back = 0 }
    if (s.alive && d < CAMP_WAKE && !P.dead) campWake(s);
  }
}
// Every camp back to full (a new game or a respawn clears FOES).
function resetCamps() { for (const s of CAMPST) { s.foes = []; if (s.alive || !s.back) s.alive = s.c.n } }
const allFoes = () => FOES.concat(BOSSES.filter(b => b.state === "fight" || b.state === "intro"));
function killFoe(e) {
  if (e.boss) return bossDie(e);
  if (e.onDie) e.onDie(e); // boss minions: eggs hit back, spore puffs
  e.dead = true; e.st = "dead"; e.deadT = .45; me.kills++;
  if (me.ci === 4) { const h = Math.round(stats().mhp * .06); me.hp = Math.min(stats().mhp, me.hp + h); popText(P.x, P.y - 80, "+" + h, "#7dffb0") } // Berserker: Bloodlust
  const q = me.quest; if (q && e.type === q.type && q.got < q.need && ++q.got >= q.need) finishQuest();
  e.kx *= 1.6; e.ky *= 1.6; ring(e.x, e.y, 4, 46, "#ffffff", .3, 4); // flies off in the hit direction, then bursts into puffs (updFoes)
  // Drops and XP: js/craft.js econ.foeKilled(e) (gold, ore); RPG wraps killFoe for XP from e.xp, e.lv. e.ore names the province ore.
  if (!e.minion) { if (typeof econ !== "undefined" && econ && typeof econ.foeKilled === "function") econ.foeKilled(e); else dropLoot(e.x, e.y, e.gold) }
  if (e.home && e.home.foes.every(f => f.dead)) { e.home.alive = 0; e.home.back = T + CAMP_BACK; e.home.foes = [] } // camp wiped: back in 2 minutes
  window.AUDIO && AUDIO.foe ? AUDIO.foe(e, "die") : snd("enemy-die"); shake(.1);
}
function updFoes(dt) {
  updCamps(dt);
  if (typeof extrasUpdate === "function") extrasUpdate(dt); // world extras: waystones, bonfires, training dummy (js/extras.js)
  for (const s of CAMPST) if (s.foes.length && !s.foes.some(e => FOES.includes(e))) { s.foes = []; s.alive = s.c.n } // FOES was cleared (respawn, new game)
  for (const e of FOES) {
    if (e.dead) { e.deadT -= dt; if (Math.abs(e.kx) + Math.abs(e.ky) > 5) { moveEnt(e, e.kx * dt, e.ky * dt); const k = Math.exp(-7 * dt); e.kx *= k; e.ky *= k } if (e.deadT <= 0 && !e.popped) { e.popped = 1; if (!e.quiet) { burst(e.x, e.y - e.h / 2, 14, [e.d.col, e.d.col2, "#ffffff"], 220, .5, 6, 200); smoke(e.x, e.y - 10, "#d8c8e0", .35) } } continue }
    // far foes sleep: no AI, no movement (they wake when the hero comes near or something hurt them)
    if (e.home && e.st !== "ret" && Math.abs(e.x - P.x) + Math.abs(e.y - P.y) > FOE_AWAKE * 1.3 && e.hp >= e.mhp) { if (e.home.kind === "pack") { const [ax, ay] = packPos(e.home); if (!boxHits(ax + e.ox, ay + e.oy, e.hw, e.hh)) { e.x = ax + e.ox; e.y = ay + e.oy } } continue }
    let edt = dt; if (e.frozen > 0) { e.frozen -= dt; edt *= .3; if (Math.random() < .1) part({ x: e.x + rand(-e.r, e.r), y: e.y - rand(0, e.h), vy: -20, life: .5, size: 3, col: "#dff4ff" }) }
    e.flash -= dt; e.stagger -= dt; e.anim += edt;
    if (e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT || 0) - dt; if (Math.random() < .3) part({ x: e.x + rand(-e.r, e.r), y: e.y - rand(0, e.h), vy: -60, life: .4, size: 4, col: pick(["#ffd27a", "#ff8a3a"]), add: 1 }); if (e.burnT <= 0) { e.burnT = .5; dealDmg(e, .12, { kb: 0, stop: 0, ultGain: 0, noCounter: 1 }) } if (e.dead) continue }
    if (Math.abs(e.kx) + Math.abs(e.ky) > 5) {
      const fast = Math.hypot(e.kx, e.ky) > 380, bump = moveEnt(e, e.kx * dt, e.ky * dt); const k = Math.exp(-9 * dt); e.kx *= k; e.ky *= k;
      if (fast && !e.bumped) { // Moonshire-style knockback: slamming into a wall or another foe hurts
        const o = FOES.find(f => f !== e && !f.dead && dist(f.x, f.y, e.x, e.y) < e.r + f.r);
        if (bump || o) { e.bumped = 1; snd("boss-slam", { rate: 1.8, vol: .4 }); shake(.15); burst(e.x, e.y - e.h / 2, 8, ["#ffffff", e.d.col], 180, .3, 4); dealDmg(e, .4, { kb: 0, stop: .03, noCounter: 1 }); if (o) { o.kx = e.kx * .8; o.ky = e.ky * .8; dealDmg(o, .4, { kb: 0, stop: 0, noCounter: 1 }) } e.kx *= -.3; e.ky *= -.3 }
      }
    } else e.bumped = 0;
    if (e.d.float || e.z > 0 || e.vz) { if (!e.d.float) { e.vz -= 900 * edt; e.z = Math.max(0, e.z + e.vz * edt); if (e.z === 0 && e.vz < 0) { e.vz = 0; e.onLand && e.onLand() } } else e.z = 14 + Math.sin(e.anim * 3) * 5 + (e.dive || 0) }
    if (e.stagger > 0) continue;
    foeAI(e, edt);
  }
  FOES = FOES.filter(e => !e.dead || e.deadT > 0);
}
function steer(e, tx, ty, sp, dt) {
  const a = Math.atan2(ty - e.y, tx - e.x); if (Math.abs(tx - e.x) > 4) e.face = tx < e.x ? -1 : 1;
  if (moveEnt(e, Math.cos(e.wa2 ?? a) * sp * dt, Math.sin(e.wa2 ?? a) * sp * dt)) { e.wa2 = a + (Math.random() < .5 ? 1.4 : -1.4); e.wt = .4 }
  if (e.wt > 0) { e.wt -= dt; if (e.wt <= 0) e.wa2 = undefined }
}
const tg = (e, o) => typeof telegraph === "function" ? telegraph(e, Object.assign({ snd: 0, glint: 0 }, o)) : null; // js/worldboss.js danger shapes
// Where a camp foe idles: its camp, or its pack's moving spot.
const homeAt = e => { if (!e.home) return null; const [x, y] = e.home.kind === "pack" ? packPos(e.home) : [e.home.c.x, e.home.c.y]; return [x + (e.ox || 0), y + (e.oy || 0)] };
function foeAI(e, dt) {
  if (e.d.think) return e.d.think(e, dt); // boss-made things (eggs, decoys) run their own code
  const d = e.d, dp = dist(e.x, e.y, P.x, P.y), home = homeAt(e);
  const sight = d.ai === "aim" || d.ai === "swoop" ? 440 : 360, aggro = !P.dead && regAt(P.x, P.y) !== "h" && (dp < sight || (e.hp < e.mhp && dp < 700));
  e.t -= dt; e.cd -= dt;
  // camp foes never chase far from home: they walk back and heal
  if (home && e.st !== "ret" && (e.st === "chase" || e.st === "idle") && dist(e.x, e.y, home[0], home[1]) > LEASH) { e.st = "ret"; e.under = 0 }
  if (e.st === "ret") { steer(e, home[0], home[1], d.sp * 1.2, dt); if (dist(e.x, e.y, home[0], home[1]) < 40) { e.st = "idle"; e.hp = e.mhp } return }
  if (!aggro && (e.st === "idle" || e.st === "chase")) {
    e.st = "idle"; e.under = 0;
    if (home && dist(e.x, e.y, home[0], home[1]) > 50) return steer(e, home[0], home[1], d.sp * (e.home.kind === "pack" ? .8 : .5), dt);
    if (e.t <= 0) { e.t = rand(1.5, 3); e.wa = rand(0, 6.28); e.wm = Math.random() < .6 } if (e.wm) steer(e, e.x + Math.cos(e.wa) * 50, e.y + Math.sin(e.wa) * 50, d.sp * .4, dt); return
  }
  if (e.st === "idle") { e.st = "chase"; part({ x: e.x, y: e.y - e.h - 16, vy: -30, life: .6, size: 12, col: "#ffe27a", kind: "txt", s: "!" }); if (window.AUDIO && AUDIO.foe) AUDIO.foe(e, "alert"); if (d.ai === "burrow") { e.under = 1; e.ut = 0 } }
  const ang = Math.atan2(P.y - e.y, P.x - e.x);
  const want = { hop: 0, shoot: 210, lunge: 150, melee: 50, lob: 230, charge: 240, spike: 100, slam: 64, bomb: 0, burrow: 0, swoop: 170, heal: 260, aim: 300 }[d.ai];
  if (e.st === "chase") {
    if (d.ai === "hop") { if (e.cd <= 0 && e.z === 0) { e.st = "wind"; e.t = .3 } return }
    if (d.ai === "burrow") { // a moving mound: closes in fast, then erupts under the hero (ring on the ground first)
      e.under = 1; e.ut = (e.ut || 0) + dt; steer(e, P.x, P.y, d.sp, dt); if (Math.random() < .5) part({ x: e.x + rand(-12, 12), y: e.y, vx: rand(-30, 30), vy: -rand(20, 60), life: .4, size: 3, col: d.col, g: 200 });
      if (dp < 34 || e.ut > 3.2) { e.st = "wind"; e.t = .75; e.tgl = tg(e, { shape: "circle", x: e.x, y: e.y, r: 62, t: .75 }); snd("sand-rumble", { rate: 1.6, vol: .4 }) } return
    }
    if (d.ai === "swoop") { // circles the hero, then dives through
      e.orb = (e.orb ?? rand(0, 6.28)) + dt * 1.6; steer(e, P.x + Math.cos(e.orb) * want, P.y + Math.sin(e.orb) * want * .7, d.sp, dt);
      if (e.cd <= 0 && dp < 300) { e.st = "wind"; e.t = .6; e.ta = ang; e.tgl = tg(e, { shape: "line", ang, len: 360, w: 34, t: .6 }); e.face = P.x < e.x ? -1 : 1 } return
    }
    if (d.ai === "bomb") { steer(e, P.x, P.y, d.sp, dt); if (dp < 64 && e.cd <= 0) { e.st = "wind"; e.t = .95; e.tgl = tg(e, { shape: "circle", x: e.x, y: e.y, r: 92, t: .95 }); snd("telegraph", { rate: 1.6, vol: .4 }) } return }
    if (dp > want + 30) steer(e, P.x, P.y, d.sp, dt); else if (dp < want - 50 && d.ai !== "melee" && d.ai !== "slam") steer(e, e.x - Math.cos(ang) * 60, e.y - Math.sin(ang) * 60, d.sp * .8, dt);
    else steer(e, e.x + Math.cos(ang + 1.57) * 40, e.y + Math.sin(ang + 1.57) * 40, d.sp * .5, dt);
    if (d.ai === "heal" && e.cd <= 0) { // heals the most hurt friend near it; with none hurt, a slow sun bolt
      let best = null; for (const f of FOES) if (!f.dead && f !== e && f.home && f.hp < f.mhp * .9 && dist(f.x, f.y, e.x, e.y) < 340 && (!best || f.hp / f.mhp < best.hp / best.mhp)) best = f;
      e.st = "wind"; e.t = .7; e.healT = best; e.ta = ang; return;
    }
    if (e.cd <= 0 && dp < want + 80) {
      e.st = "wind"; e.t = { shoot: .5, lunge: .45, melee: .5, lob: .6, charge: .6, spike: .6, slam: .85, aim: 1 }[d.ai]; e.ta = ang; e.tx = P.x; e.ty = P.y; e.face = P.x < e.x ? -1 : 1;
      if (e.minion && d.ai === "melee") telegraph(e, { shape: "cone", ang, half: 1, r: 66, t: .64, snd: 0, glint: 0 }); // boss minions (Shroomlings): the bite cone
      if (e.minion && d.ai === "charge") e.tgl = telegraph(e, { shape: "line", ang, len: 310 + e.r, w: (e.r + 18) * 2, t: 1.1, snd: 0, glint: 0 }); // boss minions (Scorpions): the dash lane
      if (d.ai === "slam") e.tgl = tg(e, { shape: "circle", x: e.x, y: e.y, r: 96 + e.r, t: .85 });
      if (d.ai === "aim") e.tgl = tg(e, { shape: "line", ang, len: 560, w: 16, t: 1 });
    }
    return;
  }
  if (e.st === "wind") {
    if (d.ai === "lunge" || d.ai === "charge") { e.ta = Math.atan2(P.y - e.y, P.x - e.x); e.face = Math.cos(e.ta) < 0 ? -1 : 1; if (e.tgl) e.tgl.ang = e.ta }
    if (d.ai === "aim" && e.t > .35) { e.ta = ang; e.face = Math.cos(ang) < 0 ? -1 : 1; if (e.tgl) { e.tgl.ang = ang; e.tgl.x = e.x; e.tgl.y = e.y } } // tracks, then locks for the last 0.35 s
    if (d.ai === "swoop") e.dive = -8 * (1 - e.t / .6); // rises before the dive
    if (e.t > 0) return;
    e.st = "act";
    switch (d.ai) {
      case "hop": { e.vz = 300; e.z = .1; e.t = .7; const a = Math.atan2(P.y - e.y, P.x - e.x); e.hv = [Math.cos(a) * Math.min(220, dp * 1.3), Math.sin(a) * Math.min(220, dp * 1.3)]; e.onLand = () => { burst(e.x, e.y, 6, [d.col, "#ffffff"], 100, .3, 4); ring(e.x, e.y, 4, 40, d.col, .3, 3); if (dist(e.x, e.y, P.x, P.y) < e.r + 22 && P.z < 10) hurtPlayer(e.atk, e); e.st = "rec"; e.t = .3; e.cd = rand(.8, 1.4) }; snd("jump", { rate: 1.5, vol: .4 }); break }
      case "shoot": { const a = Math.atan2(P.y - 28 - (e.y - e.h / 2), P.x - e.x), n = d.proj === "ice" ? 3 : 1; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .22; PROJ.push({ x: e.x, y: e.y - e.h / 2 - e.z, vx: Math.cos(b) * 270, vy: Math.sin(b) * 270, kind: d.proj, r: 7, life: 2.4, dmg: e.atk, reflect: true, from: e, col: d.proj === "ice" ? "#cfeeff" : "#9a6a4a", hits: new Set() }) } snd("arrow-shoot", { rate: 1.4, vol: .5 }); e.st = "rec"; e.t = .5; e.cd = rand(1.8, 2.6); break }
      case "aim": { PROJ.push({ x: e.x, y: e.y - e.h / 2, vx: Math.cos(e.ta) * 560, vy: Math.sin(e.ta) * 560, kind: d.bolt || "arrow", r: 6, life: 1.2, dmg: e.atk * 1.2, reflect: true, from: e, col: d.bolt ? "#ffb347" : "#e8d8b8", tint: d.bolt ? "#ff8a3a" : null, hits: new Set() }); snd(d.bolt ? "fireball-cast" : "arrow-shoot", { rate: 1.2, vol: .55 }); e.st = "rec"; e.t = .7; e.cd = rand(2.2, 3); break }
      case "lunge": e.t = .32; e.mv = [Math.cos(e.ta) * 560, Math.sin(e.ta) * 560]; e.hitDone = false; snd("dash", { rate: 1.3, vol: .5 }); break;
      case "charge": e.t = .5; e.mv = [Math.cos(e.ta) * 620, Math.sin(e.ta) * 620]; e.hitDone = false; snd("dash", { rate: .8, vol: .6 }); break;
      case "swoop": e.t = .5; e.mv = [Math.cos(e.ta) * 720, Math.sin(e.ta) * 720]; e.hitDone = false; e.dive = 0; snd("dash", { rate: 1.5, vol: .45 }); break;
      case "melee": e.t = .14; e.hitDone = false; slashFx(e.x, e.y - 26, e.ta, 60, 1.8, "rgba(255,200,200,.9)", .2, 8); snd("swing", { rate: .8, vol: .6 }); break;
      case "slam": { const R = 96 + e.r; shake(.12); ring(e.x, e.y, 10, R, d.col2, .4, 5); burst(e.x, e.y, 16, [d.col2, d.col, "#ffffff"], 220, .4, 4); snd("boss-slam", { rate: 1.4, vol: .5 }); if (dp < R && P.z < 12) hurtPlayer(e.atk * 1.3, e, "area"); e.st = "rec"; e.t = 1; e.cd = rand(2.2, 3); break } // long recovery: hit it now
      case "burrow": { e.under = 0; shake(.1); burst(e.x, e.y, 18, [d.col, d.col2, "#ffffff"], 240, .5, 4, 300); snd("boss-slam", { rate: 1.7, vol: .45 }); if (dist(e.x, e.y, P.x, P.y) < 62 && P.z < 12) hurtPlayer(e.atk * 1.2, e, "area"); e.st = "rec"; e.t = 1.8; e.cd = 0; break } // up and open for 1.8 s
      case "bomb": { const R = 92; explode(e.x, e.y, R, 0, ["#ffd27a", "#ff8a3a", "#5a4a4a"], false); if (dp < R && P.z < 12) hurtPlayer(e.atk, e, "area"); e.dead = true; e.quiet = 1; e.st = "dead"; e.deadT = .05; if (e.home && e.home.foes.every(f => f.dead)) { e.home.alive = 0; e.home.back = T + CAMP_BACK; e.home.foes = [] } return } // gives nothing: kill it before it blows
      case "heal": { const f = e.healT; if (f && !f.dead) { const h = Math.round(f.mhp * .3); f.hp = Math.min(f.mhp, f.hp + h); ring(f.x, f.y, 6, 50, "#8affd0", .5, 4); burst(f.x, f.y - f.h / 2, 12, ["#8affd0", "#ffffff"], 120, .5, 3); popText(f.x, f.y - f.h - 10, "+" + h, "#8affd0"); snd("heal", { rate: 1.3, vol: .4 }) } else PROJ.push({ x: e.x, y: e.y - e.h / 2, vx: Math.cos(e.ta) * 200, vy: Math.sin(e.ta) * 200, kind: "bolt", r: 8, life: 2.4, dmg: e.atk, reflect: true, from: e, col: "#ffd27a", hits: new Set() }); e.st = "rec"; e.t = .6; e.cd = rand(3.5, 4.5); break }
      case "lob": { const tx = P.x + P.vx * .4, ty = P.y + P.vy * .4; HAZ.push({ kind: "mark", x: tx, y: ty, r: 44, life: .9, t: 0, col: "rgba(255,120,60,.45)" }); PROJ.push({ lob: 1, sx: e.x, sy: e.y - 30, tx, ty, lt: 0, ld: .9, arc: 120, x: e.x, y: e.y, vx: 0, vy: 0, r: 8, kind: "fire", life: 9, hits: new Set(), land: p => { explode(p.tx, p.ty, 44, 0, ["#ffd27a", "#ff8a3a"], false); if (dist(p.tx, p.ty, P.x, P.y) < 50 && P.z < 12) hurtPlayer(e.atk * 1.2, { x: p.tx, y: p.ty }, "area") } }); snd("fireball-cast", { rate: 1.4, vol: .5 }); e.st = "rec"; e.t = .6; e.cd = rand(2.2, 3); break }
      case "spike": { for (let i = 0; i < 10; i++) { const b = i / 10 * 6.283 + e.anim; PROJ.push({ x: e.x, y: e.y - 22, vx: Math.cos(b) * 300, vy: Math.sin(b) * 300, kind: "needle", r: 5, life: 1.2, dmg: e.atk, reflect: true, from: e, col: "#f0e6c8", hits: new Set() }) } snd("spore-burst", { rate: 1.3, vol: .5 }); e.st = "rec"; e.t = .7; e.cd = rand(2, 2.8); break }
    }
    return;
  }
  if (e.st === "act") {
    if (d.ai === "hop") { if (e.z > 0) moveEnt(e, e.hv[0] * dt, e.hv[1] * dt, true, 0); return }
    if (d.ai === "lunge" || d.ai === "charge" || d.ai === "swoop") {
      const bump = moveEnt(e, e.mv[0] * dt, e.mv[1] * dt); if (Math.random() < .6) part({ x: e.x, y: e.y - e.z, vx: -e.mv[0] * .1, vy: -20, life: .3, size: 4, col: d.col2 });
      if (!e.hitDone && dist(e.x, e.y, P.x, P.y) < e.r + 18) { e.hitDone = true; const r = hurtPlayer(e.atk, e); if (r === "parry") { e.st = "rec"; e.t = 1.2; return } }
      if (bump && d.ai === "charge") { e.st = "rec"; e.t = .9; e.stagger = .6; shake(.1); burst(e.x, e.y, 8, [d.col2], 120, .3, 4); return }
      if (e.t <= 0) { e.st = "rec"; e.t = d.ai === "swoop" ? .8 : .5; e.cd = rand(1.6, 2.4) }
      return;
    }
    if (d.ai === "melee") {
      if (!e.hitDone && (e.minion ? edist(e.x, e.y, P.x, P.y) : dp) < 66 && Math.abs(angDiff(ang, e.ta)) < 1) { e.hitDone = true; hurtPlayer(e.atk, e) }
      if (e.t <= 0) { e.st = "rec"; e.t = .55; e.cd = rand(1.2, 1.9) }
      return;
    }
    e.st = "rec"; e.t = .4; return;
  }
  if (e.st === "rec" && e.t <= 0) { e.st = "chase"; if (d.ai === "burrow") { e.under = 1; e.ut = 0; burst(e.x, e.y, 10, [d.col], 120, .4, 3, 200) } }
}
// A parried melee foe is knocked back and staggered.
for (const k in EDEF) EDEF[k].parry = true;
function foeParried(e, perfect) { e.stagger = perfect ? 1.6 : 1; e.st = "rec"; e.t = e.stagger; e.under = 0; const a = Math.atan2(e.y - P.y, e.x - P.x); e.kx = Math.cos(a) * 520; e.ky = Math.sin(a) * 520; dealDmg(e, perfect ? 1.2 : .5, { kb: 0, stop: 0, noCounter: 1 }) }
function drawFoe(e) {
  if (e.d.draw) return e.d.draw(e);
  const d = e.d; let k = e.dead ? e.deadT / .45 : 1; const wind = e.st === "wind";
  if (e.under && !e.dead) { // burrowed: only a moving mound of earth or snow shows
    const w = e.r + 6 + Math.sin(e.anim * 14) * 2; cx.fillStyle = d.col2; cx.beginPath(); cx.ellipse(Math.round(e.x), Math.round(e.y - 3), w, 7, 0, 0, 6.283); cx.fill();
    cx.fillStyle = d.col; cx.beginPath(); cx.ellipse(Math.round(e.x), Math.round(e.y - 6), w - 4, 5, 0, 0, 6.283); cx.fill(); return;
  }
  shadow(e.x, e.y, e.r * (e.z > 0 && !d.float ? .7 : 1), .25 * k);
  if (wind) { // telegraphs
    if (d.ai === "lunge" || d.ai === "charge") { cx.strokeStyle = "rgba(255,90,90,.55)"; cx.lineWidth = e.r * 1.4; cx.beginPath(); cx.moveTo(e.x, e.y - 8); cx.lineTo(e.x + Math.cos(e.ta) * (d.ai === "charge" ? 310 : 180), e.y - 8 + Math.sin(e.ta) * (d.ai === "charge" ? 310 : 180)); cx.stroke() }
    if (d.ai === "melee") { cx.fillStyle = "rgba(255,90,90,.3)"; cx.beginPath(); cx.moveTo(e.x, e.y - 20); cx.arc(e.x, e.y - 20, 66, e.ta - .9, e.ta + .9); cx.fill() }
    if (d.ai === "hop") { cx.fillStyle = "rgba(255,90,90,.25)"; cx.beginPath(); cx.ellipse(P.x, P.y, 30, 16, 0, 0, 6.283); cx.fill() }
  }
  const y = e.y - e.z, sq = wind ? .12 * Math.sin(T * 40) : e.st === "act" && d.ai === "hop" ? -.15 : Math.sin(e.anim * 6) * .04;
  const sa = SPR[e.type] ? SPR[e.type].anims : {}, die = e.dead && sa.death, hurt = !e.dead && e.flash > 0 && sa.hurt && e.st !== "wind";
  const anim = die ? "death" : hurt ? "hurt" : e.st === "wind" || e.st === "act" ? "attack" : e.st === "chase" ? "move" : "idle", fr = die ? { frame: Math.floor((1 - k) * sa.death.frames) } : e.st === "wind" ? { frame: e.t > .2 ? 0 : 1 } : e.st === "act" ? { frame: 2 } : {};
  if (die) k = 1; // the death row plays instead of the fade
  if (e.dead) cx.globalAlpha = k;
  const o = Object.assign({ sq, white: e.flash > 0 || (wind && Math.floor(T * 16) % 2 === 0 && e.t < .25) }, fr);
  if (!drawSpr(e.type, anim, e.anim, e.x, y, e.face < 0, o)) drawFoeFallback(e, y, sq, o.white);
  cx.globalAlpha = 1;
  if (e.frozen > 0) { cx.fillStyle = "rgba(190,230,255,.35)"; cx.fillRect(e.x - e.r, y - e.h, e.r * 2, e.h) }
  if (e.stagger > 0) for (let i = 0; i < 3; i++) { const a = T * 6 + i * 2.1; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(e.x + Math.cos(a) * 14 - 2), Math.round(y - e.h - 8 + Math.sin(a) * 4), 4, 4) }
  if (!e.dead && e.hp < e.mhp) { const w = 36, x = Math.round(e.x - w / 2), yy = Math.round(y - e.h - 14); cx.fillStyle = "#241a3d"; cx.fillRect(x - 1, yy - 1, w + 2, 6); if (e.lv > 1) { cx.font = 'bold 10px "Pixelify Sans",monospace'; cx.textAlign = "right"; cx.fillStyle = "#ffe9c4"; cx.fillText(e.lv, x - 3, yy + 5) } cx.fillStyle = "#ff6a7a"; cx.fillRect(x, yy, Math.max(0, w * e.hp / e.mhp), 4) }
}
function drawFoeFallback(e, y, sq, white) {
  const d = e.d, c1 = white ? "#ffffff" : d.col, c2 = white ? "#ffffff" : d.col2, x = Math.round(e.x), f = e.face;
  cx.save(); cx.translate(x, Math.round(y)); cx.scale(1 + sq, 1 - sq);
  const R = (c, a, b, w, h) => { cx.fillStyle = c; cx.fillRect(a, b, w, h) };
  switch (e.type) {
    case "shroomling": R(c2, -4, -12, 8, 12); R(c1, -12, -24, 24, 12); R(c1, -8, -27, 16, 4); R("#ffffff", -8, -21, 4, 4); R("#ffffff", 3, -20, 3, 3); R("#2a2236", f * 2 - 3, -9, 2, 3); R("#2a2236", f * 2 + 2, -9, 2, 3); break;
    case "slime": R(c2, -16, -22, 32, 22); R(c1, -14, -26, 28, 24); R(c1, -10, -30, 20, 6); R("#ffffff88", -9, -24, 6, 6); R("#2a2236", -6 * f - 3, -18, 4, 5); R("#2a2236", 6 * f - 1, -18, 4, 5); break;
    case "sproutling": R(c2, -6, -18, 12, 18); R(c1, -14, -34, 28, 16); R("#ffffff", -8, -30, 4, 4); R("#ffffff", 4, -28, 4, 4); R("#2a2236", f * 3 - 2, -12, 3, 3); R("#2a2236", -4, -4, 3, 4); R("#2a2236", 2, -4, 3, 4); break;
    case "frostwolf": R(c2, -18, -22, 30, 12); R(c1, -18, -26, 30, 14); R(c1, f * 10 - 6, -34, 14, 14); R(c2, f * 16 - 2, -28, 6, 5); R("#2a2236", f * 12, -30, 3, 3); R(c2, -16, -12, 4, 12); R(c2, 6, -12, 4, 12); R(c1, -f * 20 - 4, -28, 8, 5); break;
    case "icesprite": R(c2, -10, -28, 20, 20); R(c1, -7, -36, 14, 32); R("#ffffff", -3, -30, 6, 6); R("#2a2236", -5, -22, 3, 3); R("#2a2236", 3, -22, 3, 3); break;
    case "skeleton": R(c1, -8, -52, 16, 14); R("#2a2236", -5, -46, 4, 4); R("#2a2236", 2, -46, 4, 4); R(c1, -7, -36, 14, 18); R(c2, -6, -32, 12, 2); R(c2, -6, -26, 12, 2); R(c1, -6, -18, 4, 18); R(c1, 2, -18, 4, 18); R("#d8dde6", f * 10, -44, 3, 26); break;
    case "emberimp": R(c2, -10, -30, 20, 20); R(c1, -8, -34, 16, 18); R(c1, -10, -40, 4, 6); R(c1, 6, -40, 4, 6); R("#fff2c0", -5, -28, 3, 3); R("#fff2c0", 2, -28, 3, 3); R("#ffd27a", -2, -12, 4, 4 + Math.sin(T * 20) * 2); break;
    case "scorpion": R(c2, -18, -14, 36, 12); R(c1, -16, -18, 32, 12); R(c1, -f * 18 - 4, -30, 8, 16); R(c1, -f * 14 - 6, -36, 10, 8); R("#2a2236", f * 10, -16, 3, 3); R(c2, f * 16, -16, 10, 6); break;
    case "bramblehog": R(c2, -18, -20, 30, 6); R(c1, -18, -18, 32, 14); R(c1, f * 12 - 4, -20, 12, 12); R("#f0e6c8", f * 18 - 1, -12, 4, 3); R("#2a2236", f * 12, -16, 2, 2); for (let i = 0; i < 4; i++) R(c2, -14 + i * 7, -24 - (i & 1) * 3, 2, 6); R(c1, -14, -6, 4, 6); R(c1, 6, -6, 4, 6); break;
    case "mossback": R(c1, -22, -26, 44, 22); R(c2, -18, -32, 36, 10); R(c2, -10, -36, 20, 6); R("#2a2236", f * 20 - 3, -16, 6, 6); R("#ffe27a", f * 22 - 1, -14, 2, 2); for (let i = 0; i < 3; i++) R(c1, -16 + i * 14, -4, 4, 4); break;
    case "wispmoth": R(c2, -3, -30, 6, 16); R(c1, -16 + Math.sin(T * 30) * 2, -34, 12, 14); R(c1, 4 - Math.sin(T * 30) * 2, -34, 12, 14); R("#ffffff", -1, -30, 2, 2); break;
    case "poacher": R(c1, -8, -50, 16, 14); R("#1a1220", -6, -44, 12, 4); R("#ffe27a", f * 2 - 1, -43, 2, 2); R(c1, -9, -36, 18, 22); R(c2, -9, -30, 18, 3); R(c1, -7, -14, 5, 14); R(c1, 2, -14, 5, 14); R("#5a3a2a", f * 12 - 1, -48, 3, 36); R("#c8c0b0", f * 12 + f * 2, -46, 1, 32); break;
    case "sandlurker": case "snowlurker": R(c2, -18, -16, 36, 14); R(c1, -16, -20, 32, 14); R("#f0e6c8", f * 14, -10, 4, 6); R("#f0e6c8", f * 8, -10, 3, 5); R("#2a2236", f * 8 - 2, -16, 3, 3); break;
    case "vulture": R(c1, -6, -40, 12, 20); R(c2, f * 6 - 3, -46, 8, 8); R("#d87a3a", f * 12, -43, 4, 3); R(c1, -22, -38 + Math.sin(T * 18) * 4, 16, 6); R(c1, 6, -38 + Math.sin(T * 18) * 4, 16, 6); break;
    case "tombhusk": R(c1, -8, -54, 16, 14); R("#2a2236", -5, -48, 3, 3); R("#ffe27a", 2, -48, 3, 3); R(c1, -9, -40, 18, 24); for (let i = 0; i < 5; i++) R(c2, -9, -38 + i * 5, 18, 1); R(c1, -7, -16, 5, 16); R(c1, 2, -16, 5, 16); R(c1, f * 10, -38, 4, 18); break;
    case "suncultist": R(c2, -9, -52, 18, 18); R("#1a1220", -6, -46, 12, 8); R("#ffd27a", -2, -44, 4, 3); R(c1, -11, -36, 22, 34); R(c2, -11, -24, 22, 3); R("#ffd27a", f * 14 - 2, -50, 5, 5); R("#8a6a3a", f * 15, -44, 2, 40); break;
    case "cinderhound": R(c1, -18, -26, 30, 14); R(c1, f * 10 - 6, -34, 14, 14); R(c2, f * 16 - 2, -28, 6, 3); R("#ffd27a", f * 12, -30, 3, 2); R(c1, -16, -12, 4, 12); R(c1, 6, -12, 4, 12); R(c2, -f * 18 - 4, -30, 6, 6); for (let i = 0; i < 3; i++) R(c2, -10 + i * 8, -28, 2, 2); break;
    case "ashbomber": { const pulse = e.st === "wind" && Math.floor(T * 14) % 2; R(c1, -12, -28, 24, 24); R(c1, -8, -32, 16, 6); R(pulse ? "#ffffff" : c2, -6, -22, 12, 10); R("#2a2236", -6, -12, 4, 2); R("#2a2236", 2, -12, 4, 2); R("#ffb347", -1, -38 - Math.sin(T * 20) * 2, 2, 6); break }
    case "obsidianbrute": R(c1, -20, -60, 40, 40); R(c1, -14, -70, 28, 12); R(c2, -8, -64, 4, 3); R(c2, 4, -64, 4, 3); R(c2, -16, -44, 32, 2); R(c1, -26, -54, 8, 34); R(c1, 18, -54, 8, 34); R(c1, -14, -20, 10, 20); R(c1, 4, -20, 10, 20); R(c2, -2, -40, 4, 10); break;
    case "flamecaller": R(c1, -10, -52, 20, 16); R("#1a1220", -6, -46, 12, 8); R(c2, -3, -44, 2, 2); R(c2, 1, -44, 2, 2); R(c1, -12, -36, 24, 34); R("#3a1010", -12, -24, 24, 3); R("#6a4a3a", f * 14, -50, 3, 46); R(c2, f * 14 - 3, -56 - Math.sin(T * 16) * 2, 8, 8); break;
    case "rimebat": R(c1, -6, -34, 12, 12); R(c2, -4, -30, 2, 2); R(c2, 2, -30, 2, 2); R(c1, -22, -36 + Math.sin(T * 22) * 5, 16, 5); R(c1, 6, -36 + Math.sin(T * 22) * 5, 16, 5); R(c2, -6, -38, 2, 4); R(c2, 4, -38, 2, 4); break;
    case "revenant": R(c1, -8, -58, 16, 14); R("#1a1220", -6, -52, 12, 6); R(c2, -4, -50, 2, 2); R(c2, 2, -50, 2, 2); R(c1, -11, -44, 22, 26); R("#4a5a7a", -11, -30, 22, 3); R(c1, -8, -18, 6, 18); R(c1, 2, -18, 6, 18); R("#dff4ff", f * 12, -60, 3, 40); R(c2, f * 12 - 2, -62, 7, 4); break;
    case "golemite": R(c1, -20, -48, 40, 34); R(c2, -14, -56, 28, 10); R("#1c2634", -8, -40, 4, 4); R("#1c2634", 4, -40, 4, 4); R(c2, -6, -52, 4, 4); R(c1, -24, -42, 6, 26); R(c1, 18, -42, 6, 26); R(c1, -14, -14, 10, 14); R(c1, 4, -14, 10, 14); break;
    case "cactling": R(c2, -12, -42, 24, 40); R(c1, -10, -42, 20, 40); R(c1, -18, -30, 8, 6); R(c1, 10, -26, 8, 6); R(d.col2, -4, -48, 8, 6); R("#2a2236", -5, -32, 3, 4); R("#2a2236", 3, -32, 3, 4); break;
  }
  cx.restore();
}

/* ---------- Quests (Blox Fruits style: take one from the quest master, defeat N foes, get paid at once) ---------- */
/* ---------- Quests (Blox Fruits style: take one from the quest master, defeat N foes, get paid at once) ---------- */
function newQuest() {
  const reg = POOL[P.zone] ? P.zone : pick(Object.keys(POOL)); // the land you are in, else any
  const type = pick([...new Set(POOL[reg])]), need = 6 + Math.floor(rand(0, 5));
  me.quest = { type, reg, need, got: 0, gold: 40 + need * 8 };
  return me.quest;
}
function finishQuest() {
  const q = me.quest; me.quest = null; me.gold += q.gold; snd("level-up", { rate: 1.2 }); snd("coin");
  if (window.UI) UI.banner("Quest complete!", "#8affd0", `+${q.gold} gold · see the Quest Master for more`);
  ring(P.x, P.y, 10, 120, "#8affd0", .5, 6);
}
/* ---------- Bosses ---------- */
// Four guardians per province, harder going outward from Aurelia (world/terrain.js LAYOUT.bosses: home x, y and level).
// BOSS_HOMES has all sixteen, the four newer bosses (goose, widow, ashknight, hierophant: js/darkbosses.js) included;
// placeBosses() moves any boss to its home once every script has loaded. tier: danger 1 to 5 (stars on the boss bar).
// scol: claw slash colour, wcol/bcols: shockwave colours, pcol/spitSnd: spread shots, pool: lobbed puddles, minion: summons, dust: charge dust, spd: walk speed.
const BOSS_HOMES = {}; for (const id in WG.L.bosses) { const [x, y, lv] = WG.L.bosses[id]; BOSS_HOMES[id] = { x, y, lv } }
const H = (id, dx, dy) => ({ hx: BOSS_HOMES[id].x + dx, hy: BOSS_HOMES[id].y + dy, lv: BOSS_HOMES[id].lv });
const BOSSES = [
  { id: "golem", n: "Cinder Golem", sub: "Warden of the Ash Gate", ...H("golem", 0, 0), mhp: 1350, atk: 23, r: 46, h: 140, tier: 1, col: "#8a6a7a", col2: "#ffb86a", gold: 250, spd: .75, roar: .55, scol: "rgba(255,170,100,.9)", wcol: "rgba(255,170,90,.9)", bcols: ["#9c7a8c", "#ffb86a"], pool: { fill: "#c8502a", cols: ["#ffb86a", "#ff7a3a"], snd: "fireball-cast" } },
  { id: "forge", n: "Forgemaster", sub: "Smith of the Burning Terrace", ...H("forge", 0, 0), mhp: 1400, atk: 23, r: 50, h: 150, tier: 3, col: "#6a5a5a", col2: "#ff9a3a", gold: 1000, roar: .8, scol: "rgba(255,170,100,.9)" }, // js/newbosses.js
  { id: "dragon", n: "Inferno Dragon", sub: "Tyrant of Ashfall", ...H("dragon", 0, 0), mhp: 2100, atk: 30, r: 58, h: 150, tier: 4, col: "#e0603a", col2: "#ffd27a", gold: 1600, roar: .7 },
  ...[[0, 0], [-150, 70], [150, 70]].map(([dx, dy], i) => ({ id: i ? "boar" + (i + 1) : "boar", n: "Thornback Boar", tn: "Thornback Boars", sub: "Terror of the Meadows", ...H("boar", dx, dy), mhp: 600, atk: 20, r: 52, h: 100, tier: 1, col: "#a8784a", col2: "#8ac86a", gold: 90, spd: 1.3, roar: 1.1, sidekick: i ? 1 : 0, scol: "rgba(230,245,190,.9)", wcol: "rgba(190,230,140,.9)", bcols: ["#a8c878", "#d8c8a0"], pcol: "#9ad07a", spitSnd: "swing", dust: ["#b8d79a", "#d8c8a0"] })), // a pack of three (js/bosses.js)
  { id: "stag", n: "Storm Stag", sub: "Herald of the Meadow Storms", ...H("stag", 0, 0), mhp: 2200, atk: 26, r: 52, h: 150, tier: 2, col: "#8ab0d0", col2: "#e8f6ff", gold: 500, spd: 1.2, roar: 1.2, scol: "rgba(200,235,255,.9)" }, // js/newbosses.js
  { id: "mushroom", n: "Mushroom King", sub: "Sovereign of Spores", ...H("mushroom", 0, 0), mhp: 1300, atk: 22, r: 52, h: 130, tier: 3, col: "#b85a8a", col2: "#f2e6d0", gold: 1000, roar: .9 },
  { id: "scarab", tn: "Scarab Queen and King", n: "Scarab Queen", sub: "Jewel of the Dunes", ...H("scarab", 0, 0), mhp: 1100, atk: 24, r: 52, h: 110, tier: 2, col: "#3aa89a", col2: "#ffd27a", gold: 250, spd: 1.1, roar: 1.3, pcol: "#ffd27a", spitSnd: "sand-rumble", minion: "scorpion" },
  { id: "scarabking", n: "Scarab King", sub: "Consort of the Dunes", ...H("scarab", 150, 20), mhp: 1200, atk: 25, r: 52, h: 125, tier: 2, col: "#5a4ab8", col2: "#ffd27a", gold: 250, roar: 1, sidekick: 1 }, // fights beside the Queen (js/bosses.js)
  { id: "sandworm", n: "Dune Sandworm", sub: "Terror Beneath the Dunes", ...H("sandworm", 0, 0), mhp: 1200, atk: 23, r: 50, h: 160, tier: 3, col: "#d89a5a", col2: "#7a4a3a", gold: 1000, roar: .6 },
  { id: "pharaoh", n: "Sand Pharaoh", sub: "King of the Living Coffins", ...H("pharaoh", 0, 0), mhp: 1700, atk: 27, r: 46, h: 150, tier: 4, col: "#d8a83a", col2: "#3a8a7a", gold: 1600, roar: .9, scol: "rgba(255,215,140,.9)" }, // js/newbosses.js
  { id: "yeti", n: "Frost Yeti", sub: "Fury of Frostpeak", ...H("yeti", 0, 0), mhp: 1500, atk: 24, r: 54, h: 150, tier: 3, col: "#e8f2fa", col2: "#6a8ab8", gold: 1000, roar: .65 },
  { id: "wraith", n: "Frost Wraith", sub: "Whisper of the Peaks", ...H("wraith", 0, 0), mhp: 1600, atk: 27, r: 36, h: 160, tier: 4, col: "#bcd8f0", col2: "#8fd0ff", gold: 1600, spd: 1.1, roar: 1.5, scol: "rgba(210,240,255,.9)", pcol: "#cfeeff", spitSnd: "ice-shatter" },
  { id: "wraithclone", n: "Wraith Clone", sub: "Mirror of the Peaks", ...H("wraith", 0, 0), mhp: 1, atk: 27, r: 36, h: 160, tier: 4, col: "#bcd8f0", col2: "#ff9aa8", gold: 0, roar: 1.5, sidekick: 1, clone: 1 }, // the Wraith summons it when enraged (js/bosses.js)
  { id: "keys", n: "2011 Keys", sub: "Recovered from the Jupiter Tape", ...H("keys", 0, 0), mhp: 2200, atk: 30, r: 44, h: 160, tier: 5, col: "#bfe8ff", col2: "#5ae0ff", gold: 2500, roar: 1.6, scol: "rgba(170,240,255,.9)" } // js/newbosses.js
];
let activeBoss = null, CINE = null; // CINE: the boss awakening cutscene in progress
// The boss controller, attacks, drawing and dev tools live in js/bosses.js.
// Moves every boss (also ones other scripts added) to its home from the layout; runs once, from extrasUpdate.
function placeBosses() {
  for (const b of BOSSES) {
    const id = b.id === "scarabking" ? "scarab" : b.id === "wraithclone" ? "wraith" : b.id.replace(/^boar\d$/, "boar"), h = BOSS_HOMES[id]; if (!h) continue;
    const want = H(id, 0, 0); if (b.id === "scarabking") want.hx += 150; if (b.id === "boar2") { want.hx -= 150; want.hy += 70 } if (b.id === "boar3") { want.hx += 150; want.hy += 70 }
    b.lv = b.lv || h.lv; if (Math.abs(b.hx - want.hx) + Math.abs(b.hy - want.hy) > 2 && (b.state === "sleep" || b.state === "gone" || b.state === undefined)) { b.hx = want.hx; b.hy = want.hy; b.x = b.hx; b.y = b.hy }
  }
}

/* ---------- Aurelia: buildings, NPCs, signs; outposts; chests ---------- */
const CX0 = WG.L.city.x, CY0 = WG.L.city.y;
const BUILD = [ // round the plaza; the fountain stands just north of the spawn point
  { img: "potion-shop", x: CX0 - 440, y: CY0 - 300, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "blacksmith", x: CX0 + 440, y: CY0 - 300, w: 320, h: 256, solid: [-150, -100, 300, 90] },
  { img: "inn", x: CX0 - 440, y: CY0 + 400, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "stall-2", x: CX0 + 360, y: CY0 + 300, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "stall-1", x: CX0 + 540, y: CY0 + 470, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "fountain", x: SPAWN.x, y: SPAWN.y - 50, w: 192, h: 192, solid: [-84, -90, 168, 84] }
];
BUILD.forEach(b => RECTS.push({ x: b.x + b.solid[0], y: b.y + b.solid[1], w: b.solid[2], h: b.solid[3] }));
const NPCS = [
  { id: "merchant", n: "Mira the Merchant", x: CX0 - 390, y: CY0 - 190, hair: "#e06b8b", out: "#7b5fbf", w: "staff", ac: "#c58bff", shop: "potions", lines: ["Potions brewed fresh every dawn!", "Press 1, 2 or 3 in battle to drink one."] },
  { id: "blacksmith", n: "Borin the Blacksmith", x: CX0 + 340, y: CY0 - 190, hair: "#2b1b17", out: "#c1474d", w: "axe", ac: "#ff7a5c", shop: "smith", lines: ["Sharper steel, tougher armour. Gold first, mind you."] },
  { id: "innkeeper", n: "Old Tam", x: CX0 - 300, y: CY0 + 470, hair: "#e8e8f0", out: "#3e9a6a", w: "mace", ac: "#ffd45c", shop: "inn", lines: ["Rest your bones, traveller. Your journey is written in my book."] },
  { id: "mystic", n: "Seren the Mystic", x: CX0 + 300, y: CY0 + 120, hair: "#9b6bd8", out: "#3b3b52", w: "staff", ac: "#c58bff", shop: "mystic", lines: ["Elixirs and heart crystals… for those who can pay."] },
  { id: "quest", n: "Quest Master Bram", x: CX0 + 140, y: CY0 + 330, hair: "#8a5a3a", out: "#5a6a8a", w: "spear", ac: "#8affd0", quest: true, lines: ["Work for the realm and I'll pay in gold and experience."] },
  { id: "sage", n: "Sage Elowen", x: CX0 - 160, y: CY0 + 330, hair: "#f2d16b", out: "#4a7fd0", w: "staff", ac: "#6fb4ff", lines: ["Four provinces ring Aurelia, and four guardians hold each. The farther from the city, the harder they fight.", "West lie the Meadows, the gentlest land: begin there. South, the Dunes. East, the Volcano. North, Frostpeak, hardest of all.", "Mountains part the provinces. Each has a pass to its neighbours, and outposts where you may rest by the fire.", "Parry with Right Click, or time your slash into an attack. A perfect parry staggers anything.", "A guardian's shockwaves and shots hit you even mid-jump. Roll through them with Shift."] }
];
// Outposts (two per province): a bonfire that heals, a merchant and a keeper who lets you rest. RPG uses OUTPOSTS for NPCs and respawns.
const OUTPOSTS = WG.L.outposts.map(o => Object.assign({}, o, { fire: WG.FIRES[o.id] }));
for (const o of OUTPOSTS) {
  const f = o.fire;
  NPCS.push({ id: "merchant-" + o.id, spr: "merchant", n: "Trader of " + o.n, x: f.x - 76, y: f.y - 30, hair: "#a87a5a", out: "#5a4a6a", w: "staff", ac: "#c58bff", shop: "potions", lines: ["Few walk this far. I keep potions for those who do."] });
  NPCS.push({ id: "keeper-" + o.id, spr: "innkeeper", n: "Keeper of " + o.n, x: f.x + 70, y: f.y - 36, hair: "#d8d8e0", out: "#4a5a4a", w: "mace", ac: "#ffd45c", shop: "inn", lines: ["Sit by the fire. It remembers you, should you fall."] });
}
const SIGNS = [
  { x: CX0 + 110, y: CY0 - 960, n: "North gate: Frostpeak Highlands", d: "Level 16 to 20 · Yeti, Wraith, Hierophant, 2011 Keys" },
  { x: CX0 - 960, y: CY0 + 110, n: "West gate: Whisperleaf Meadows", d: "Level 1 to 5 · Boars, Storm Stag, Mushroom King, Honk Lord · Start here" },
  { x: CX0 + 960, y: CY0 + 110, n: "East gate: Ashfall Volcano", d: "Level 11 to 15 · Golem, Ashknight, Forgemaster, Dragon" },
  { x: CX0 + 110, y: CY0 + 960, n: "South gate: Sunscar Dunes", d: "Level 6 to 10 · Scarabs, Sandworm, Glass Widow, Pharaoh" }
];
for (const o of OUTPOSTS) SIGNS.push({ x: o.fire.x - 30, y: o.fire.y + 150, n: o.n + " outpost", d: REGION[o.prov].n + " · " + REGION[o.prov].lv + " · rest at the fire" });
const CHESTS = WG.CHESTS.map(c => { const r = seeded(c.id.split("").reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % 2147483646 + 1); return { id: "v2" + c.id, x: c.x, y: c.y, gold: 40 * c.tier + Math.floor(r() * 60 * c.tier), item: ["hp", "hp", "mp", c.tier > 2 ? "elixir" : "hp"][Math.floor(r() * 4)] } });
function nearestThing() {
  let best = null, bd = 70;
  for (const n of NPCS) { const d = dist(P.x, P.y, n.x, n.y); if (d < bd) { bd = d; best = { k: "npc", o: n } } }
  for (const s of SIGNS) { const d = dist(P.x, P.y, s.x, s.y); if (d < bd) { bd = d; best = { k: "sign", o: s } } }
  for (const c of CHESTS) { if (me.chests.includes(c.id)) continue; const d = dist(P.x, P.y, c.x, c.y); if (d < bd) { bd = d; best = { k: "chest", o: c } } }
  return best;
}
function openChest(c) {
  me.chests.push(c.id); heroPose("pickup", .4); snd("chest"); me.items[c.item]++; dropLoot(c.x, c.y - 10, c.gold); if (!lowFx()) flash(.15, "#ffe27a");
  burst(c.x, c.y - 20, 24, ["#ffe27a", "#ffffff"], 220, .6, 4); popText(c.x, c.y - 60, "+1 " + ITEMS[c.item].n, "#ffffff", true); if (window.UI) UI.save();
}
function worldDrawables() {
  const out = [], [vx, vy, vw, vh] = camView(), near = (x, y, m) => x > vx - m && x < vx + vw + m && y > vy - 60 && y < vy + vh + m * 2;
  propDrawables(out, vx, vy, vw, vh); // trees, rocks, tents, landmarks (js/engine.js)
  for (const b of BUILD) if (near(b.x, b.y, 300)) out.push({ y: b.y, d: () => { const im = IMG[b.img]; if (im && im.complete) cx.drawImage(im, Math.round(b.x - b.w / 2), Math.round(b.y - b.h + 10)) } });
  for (const n of NPCS) if (near(n.x, n.y, 100)) out.push({ y: n.y, d: () => { shadow(n.x, n.y, 12, .28); if (!drawSpr(n.spr || n.id, "idle", T, n.x, n.y, P.x < n.x, {})) { cx.save(); cx.translate(n.x, n.y); cx.scale(2, 2); drawChar(cx, 0, 0, P.y > n.y + 10 ? 0 : P.x < n.x ? 2 : 3, false, { hair: n.hair, out: n.out, cape: false, w: n.w, ac: n.ac }, T + n.x); cx.restore() } } });
  if (typeof extrasDraw === "function") extrasDraw(out); // js/extras.js
  for (const s of SIGNS) if (near(s.x, s.y, 100)) out.push({ y: s.y, d: () => { const im = IMG.signpost; if (im.complete) cx.drawImage(im, s.x - 32, s.y - 60) } });
  for (const c of CHESTS) if (near(c.x, c.y, 100)) out.push({ y: c.y, d: () => { const open = me.chests.includes(c.id), im = IMG[open ? "chest-open" : "chest"]; if (im.complete) cx.drawImage(im, c.x - 32, c.y - 56); if (!open && Math.random() < .05) part({ x: c.x + rand(-20, 20), y: c.y - rand(20, 50), vy: -20, life: .8, size: 4, col: "#ffe27a", add: 1 }) } });
  return out;
}
const toastMsg = s => { if (window.UI) UI.toast(s) };
