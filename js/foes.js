/* Eternal Realms foes and places: biome enemies, the twelve bosses, hub buildings, NPCs and chests. Uses js/engine.js and js/game.js. */

/* ---------- Reachability from the hub (tiles), used for spawns and chests ---------- */
const REACH = new Uint8Array(65536), HT = [Math.floor(SPAWN.x / 32), Math.floor(SPAWN.y / 32)]; // HT: the spawn tile
{
  const q = [HT[1] * 256 + HT[0]]; REACH[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i & 255, y = i >> 8; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 255 || ny > 255) continue; const j = ny * 256 + nx; if (!REACH[j] && ".=^".includes(TG[ny][nx])) { REACH[j] = 1; q.push(j) } } }
}
const SPOTS = { g: [], s: [], v: [], d: [] };
for (let y = 2; y < 254; y++) for (let x = 2; x < 254; x++) {
  if (!REACH[y * 256 + x] || TG[y][x] !== ".") continue;
  let ok = true; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (TG[y + dy][x + dx] !== ".") { ok = false; break }
  const r = RG[y][x]; if (ok && SPOTS[r] && Math.hypot(x - HT[0], y - HT[1]) > 40) SPOTS[r].push([x, y]);
}
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- Enemies ---------- */
const EDEF = {
  slime: { n: "Slime", hp: 40, atk: 10, sp: 70, r: 17, h: 30, gold: 4, ai: "hop", col: "#86d49a", col2: "#4e9a6a" },
  sproutling: { n: "Sproutling", hp: 34, atk: 9, sp: 62, r: 14, h: 38, gold: 5, ai: "shoot", proj: "seed", col: "#d77a96", col2: "#f2e6d0" },
  frostwolf: { n: "Frost Wolf", hp: 52, atk: 13, sp: 125, r: 19, h: 36, gold: 6, ai: "lunge", col: "#d8e8f4", col2: "#7c94b8" },
  icesprite: { n: "Ice Sprite", hp: 36, atk: 11, sp: 70, r: 14, h: 50, gold: 6, ai: "shoot", proj: "ice", float: 1, col: "#bfe6ff", col2: "#6aa8e0" },
  skeleton: { n: "Skeleton", hp: 46, atk: 12, sp: 74, r: 15, h: 54, gold: 6, ai: "melee", col: "#efe6d6", col2: "#8a7a8c" },
  emberimp: { n: "Ember Imp", hp: 32, atk: 11, sp: 85, r: 13, h: 40, gold: 5, ai: "lob", float: 1, col: "#ff8a5a", col2: "#a83a4a" },
  scorpion: { n: "Scorpion", hp: 56, atk: 13, sp: 88, r: 19, h: 30, gold: 7, ai: "charge", col: "#e0a060", col2: "#8a4a3a" },
  cactling: { n: "Cactling", hp: 62, atk: 11, sp: 46, r: 16, h: 42, gold: 6, ai: "spike", col: "#7ab87a", col2: "#f0c8d8" }
};
const POOL = { v: ["skeleton", "emberimp", "skeleton"], g: ["slime", "sproutling", "slime"], s: ["frostwolf", "icesprite"], d: ["scorpion", "cactling"] };
let FOES = [];
function makeFoe(type, x, y) {
  const d = EDEF[type];
  const e = { type, d, x, y, hp: d.hp, mhp: d.hp, atk: d.atk, r: d.r, h: d.h, hw: d.r * .6, hh: 8, st: "idle", t: rand(0, 2), cd: rand(1, 2.5), face: 1, flash: 0, kx: 0, ky: 0, frozen: 0, burn: 0, stagger: 0, z: 0, vz: 0, dead: false, anim: 0, wa: rand(0, 6.28), gold: d.gold };
  e.onParry = perfect => foeParried(e, perfect); return e;
}
function spawner(dt) {
  spawner.t = (spawner.t || 0) - dt; if (spawner.t > 0) return; spawner.t = .8;
  FOES = FOES.filter(e => !(dist(e.x, e.y, P.x, P.y) > 1700 && e.st !== "dead"));
  const r = regAt(P.x, P.y); if (!SPOTS[r] || P.dead) return;
  const near = FOES.filter(e => !e.dead && dist(e.x, e.y, P.x, P.y) < 1200).length;
  if (near >= 8 || BOSSES.some(b => b.state === "fight" && dist(P.x, P.y, b.hx, b.hy) < 1200)) return; // only near a fight's arena
  for (let k = 0; k < 12; k++) {
    const [tx, ty] = pick(SPOTS[r]), x = tx * 32 + 16, y = ty * 32 + 24, d = dist(x, y, P.x, P.y);
    if (d < 520 || d > 1000) continue;
    if (BOSSES.some(b => dist(x, y, b.hx, b.hy) < 520)) continue;
    const type = pick(POOL[r]);
    const n = type === "slime" || type === "skeleton" ? (Math.random() < .5 ? 2 : 1) : 1;
    for (let i = 0; i < n; i++) FOES.push(makeFoe(type, x + i * 30, y + i * 10));
    break;
  }
}
const allFoes = () => FOES.concat(BOSSES.filter(b => b.state === "fight" || b.state === "intro"));
function killFoe(e) {
  if (e.boss) return bossDie(e);
  if (e.onDie) e.onDie(e); // boss minions: eggs hit back, spore puffs
  e.dead = true; e.st = "dead"; e.deadT = .45; me.kills++;
  if (me.ci === 4) { const h = Math.round(stats().mhp * .06); me.hp = Math.min(stats().mhp, me.hp + h); popText(P.x, P.y - 80, "+" + h, "#7dffb0") } // Berserker: Bloodlust
  const q = me.quest; if (q && e.type === q.type && q.got < q.need && ++q.got >= q.need) finishQuest();
  e.kx *= 1.6; e.ky *= 1.6; ring(e.x, e.y, 4, 46, "#ffffff", .3, 4); // flies off in the hit direction, then bursts into puffs (updFoes)
  if (!e.minion) { if (typeof econ !== "undefined" && econ && typeof econ.foeKilled === "function") econ.foeKilled(e); else dropLoot(e.x, e.y, e.gold) } // gold and the area-ore chance (js/craft.js); boss minions drop nothing
  snd("enemy-die"); shake(.1);
}
function updFoes(dt) {
  spawner(dt);
  if (typeof extrasUpdate === "function") extrasUpdate(dt); // world extras: waystones, training dummy (js/extras.js, ECONOMY)
  for (const e of FOES) {
    if (e.dead) { e.deadT -= dt; if (Math.abs(e.kx) + Math.abs(e.ky) > 5) { moveEnt(e, e.kx * dt, e.ky * dt); const k = Math.exp(-7 * dt); e.kx *= k; e.ky *= k } if (e.deadT <= 0 && !e.popped) { e.popped = 1; burst(e.x, e.y - e.h / 2, 14, [e.d.col, e.d.col2, "#ffffff"], 220, .5, 6, 200); smoke(e.x, e.y - 10, "#d8c8e0", .35) } continue }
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
    if (e.d.float || e.z > 0 || e.vz) { if (!e.d.float) { e.vz -= 900 * edt; e.z = Math.max(0, e.z + e.vz * edt); if (e.z === 0 && e.vz < 0) { e.vz = 0; e.onLand && e.onLand() } } else e.z = 14 + Math.sin(e.anim * 3) * 5 }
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
function foeAI(e, dt) {
  if (e.d.think) return e.d.think(e, dt); // boss-made things (eggs, decoys) run their own code
  const d = e.d, dp = dist(e.x, e.y, P.x, P.y), aggro = !P.dead && (dp < 360 || (e.hp < e.mhp && dp < 700));
  e.t -= dt; e.cd -= dt;
  if (!aggro && (e.st === "idle" || e.st === "chase")) { e.st = "idle"; if (e.t <= 0) { e.t = rand(1.5, 3); e.wa = rand(0, 6.28); e.wm = Math.random() < .6 } if (e.wm) steer(e, e.x + Math.cos(e.wa) * 50, e.y + Math.sin(e.wa) * 50, d.sp * .4, dt); return }
  if (e.st === "idle") { e.st = "chase"; part({ x: e.x, y: e.y - e.h - 16, vy: -30, life: .6, size: 12, col: "#ffe27a", kind: "txt", s: "!" }) }
  const ang = Math.atan2(P.y - e.y, P.x - e.x);
  const want = { hop: 0, shoot: 210, lunge: 150, melee: 50, lob: 230, charge: 240, spike: 100 }[d.ai];
  if (e.st === "chase") {
    if (d.ai === "hop") { if (e.cd <= 0 && e.z === 0) { e.st = "wind"; e.t = .3 } return }
    if (dp > want + 30) steer(e, P.x, P.y, d.sp, dt); else if (dp < want - 50 && d.ai !== "melee") steer(e, e.x - Math.cos(ang) * 60, e.y - Math.sin(ang) * 60, d.sp * .8, dt);
    else steer(e, e.x + Math.cos(ang + 1.57) * 40, e.y + Math.sin(ang + 1.57) * 40, d.sp * .5, dt);
    if (e.cd <= 0 && dp < want + 80) { e.st = "wind"; e.t = { shoot: .5, lunge: .45, melee: .5, lob: .6, charge: .6, spike: .6 }[d.ai]; e.ta = ang; e.tx = P.x; e.ty = P.y; e.face = P.x < e.x ? -1 : 1;
      if (e.minion && d.ai === "melee") telegraph(e, { shape: "cone", ang, half: 1, r: 66, t: .64, snd: 0, glint: 0 }); // boss minions (Shroomlings): the bite cone
      if (e.minion && d.ai === "charge") e.tgl = telegraph(e, { shape: "line", ang, len: 310 + e.r, w: (e.r + 18) * 2, t: 1.1, snd: 0, glint: 0 }) } // boss minions (Scorpions): the dash lane
    return;
  }
  if (e.st === "wind") {
    if (d.ai === "lunge" || d.ai === "charge") { e.ta = Math.atan2(P.y - e.y, P.x - e.x); e.face = Math.cos(e.ta) < 0 ? -1 : 1; if (e.tgl) e.tgl.ang = e.ta }
    if (e.t > 0) return;
    e.st = "act";
    switch (d.ai) {
      case "hop": { e.vz = 300; e.z = .1; e.t = .7; const a = Math.atan2(P.y - e.y, P.x - e.x); e.hv = [Math.cos(a) * Math.min(220, dp * 1.3), Math.sin(a) * Math.min(220, dp * 1.3)]; e.onLand = () => { burst(e.x, e.y, 6, [d.col, "#ffffff"], 100, .3, 4); ring(e.x, e.y, 4, 40, d.col, .3, 3); if (dist(e.x, e.y, P.x, P.y) < e.r + 22 && P.z < 10) hurtPlayer(e.atk, e); e.st = "rec"; e.t = .3; e.cd = rand(.8, 1.4) }; snd("jump", { rate: 1.5, vol: .4 }); break }
      case "shoot": { const a = Math.atan2(P.y - 28 - (e.y - e.h / 2), P.x - e.x), n = d.proj === "ice" ? 3 : 1; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .22; PROJ.push({ x: e.x, y: e.y - e.h / 2 - e.z, vx: Math.cos(b) * 270, vy: Math.sin(b) * 270, kind: d.proj, r: 7, life: 2.4, dmg: e.atk, reflect: true, from: e, col: d.proj === "ice" ? "#cfeeff" : "#9a6a4a", hits: new Set() }) } snd("arrow-shoot", { rate: 1.4, vol: .5 }); e.st = "rec"; e.t = .5; e.cd = rand(1.8, 2.6); break }
      case "lunge": e.t = .32; e.lv = [Math.cos(e.ta) * 560, Math.sin(e.ta) * 560]; e.hitDone = false; snd("dash", { rate: 1.3, vol: .5 }); break;
      case "charge": e.t = .5; e.lv = [Math.cos(e.ta) * 620, Math.sin(e.ta) * 620]; e.hitDone = false; snd("dash", { rate: .8, vol: .6 }); break;
      case "melee": e.t = .14; e.hitDone = false; slashFx(e.x, e.y - 26, e.ta, 60, 1.8, "rgba(255,200,200,.9)", .2, 8); snd("swing", { rate: .8, vol: .6 }); break;
      case "lob": { const tx = P.x + P.vx * .4, ty = P.y + P.vy * .4; HAZ.push({ kind: "mark", x: tx, y: ty, r: 44, life: .9, t: 0, col: "rgba(255,120,60,.45)" }); PROJ.push({ lob: 1, sx: e.x, sy: e.y - 30, tx, ty, lt: 0, ld: .9, arc: 120, x: e.x, y: e.y, vx: 0, vy: 0, r: 8, kind: "fire", life: 9, hits: new Set(), land: p => { explode(p.tx, p.ty, 44, 0, ["#ffd27a", "#ff8a3a"], false); if (dist(p.tx, p.ty, P.x, P.y) < 50 && P.z < 12) hurtPlayer(e.atk * 1.2, { x: p.tx, y: p.ty }, "area") } }); snd("fireball-cast", { rate: 1.4, vol: .5 }); e.st = "rec"; e.t = .6; e.cd = rand(2.2, 3); break }
      case "spike": { for (let i = 0; i < 10; i++) { const b = i / 10 * 6.283 + e.anim; PROJ.push({ x: e.x, y: e.y - 22, vx: Math.cos(b) * 300, vy: Math.sin(b) * 300, kind: "needle", r: 5, life: 1.2, dmg: e.atk, reflect: true, from: e, col: "#f0e6c8", hits: new Set() }) } snd("spore-burst", { rate: 1.3, vol: .5 }); e.st = "rec"; e.t = .7; e.cd = rand(2, 2.8); break }
    }
    return;
  }
  if (e.st === "act") {
    if (d.ai === "hop") { if (e.z > 0) moveEnt(e, e.hv[0] * dt, e.hv[1] * dt, true, 0); return }
    if (d.ai === "lunge" || d.ai === "charge") {
      const bump = moveEnt(e, e.lv[0] * dt, e.lv[1] * dt); if (Math.random() < .6) part({ x: e.x, y: e.y, vx: -e.lv[0] * .1, vy: -20, life: .3, size: 4, col: d.col2 });
      if (!e.hitDone && dist(e.x, e.y, P.x, P.y) < e.r + 18) { e.hitDone = true; const r = hurtPlayer(e.atk, e); if (r === "parry") { e.st = "rec"; e.t = 1.2; return } }
      if (bump && d.ai === "charge") { e.st = "rec"; e.t = .9; e.stagger = .6; shake(.1); burst(e.x, e.y, 8, [d.col2], 120, .3, 4); return }
      if (e.t <= 0) { e.st = "rec"; e.t = .5; e.cd = rand(1.6, 2.4) }
      return;
    }
    if (d.ai === "melee") {
      if (!e.hitDone && (e.minion ? edist(e.x, e.y, P.x, P.y) : dp) < 66 && Math.abs(angDiff(ang, e.ta)) < 1) { e.hitDone = true; hurtPlayer(e.atk, e) }
      if (e.t <= 0) { e.st = "rec"; e.t = .55; e.cd = rand(1.2, 1.9) }
      return;
    }
    e.st = "rec"; e.t = .4; return;
  }
  if (e.st === "rec" && e.t <= 0) e.st = "chase";
}
// A parried melee foe is knocked back and staggered.
for (const k in EDEF) EDEF[k].parry = true;
function foeParried(e, perfect) { e.stagger = perfect ? 1.6 : 1; e.st = "rec"; e.t = e.stagger; const a = Math.atan2(e.y - P.y, e.x - P.x); e.kx = Math.cos(a) * 520; e.ky = Math.sin(a) * 520; dealDmg(e, perfect ? 1.2 : .5, { kb: 0, stop: 0, noCounter: 1 }) }
function drawFoe(e) {
  if (e.d.draw) return e.d.draw(e);
  const d = e.d, k = e.dead ? e.deadT / .45 : 1, wind = e.st === "wind";
  shadow(e.x, e.y, e.r * (e.z > 0 && !d.float ? .7 : 1), .25 * k);
  if (wind) { // telegraphs
    if (d.ai === "lunge" || d.ai === "charge") { cx.strokeStyle = "rgba(255,90,90,.55)"; cx.lineWidth = e.r * 1.4; cx.beginPath(); cx.moveTo(e.x, e.y - 8); cx.lineTo(e.x + Math.cos(e.ta) * (d.ai === "charge" ? 310 : 180), e.y - 8 + Math.sin(e.ta) * (d.ai === "charge" ? 310 : 180)); cx.stroke() }
    if (d.ai === "melee") { cx.fillStyle = "rgba(255,90,90,.3)"; cx.beginPath(); cx.moveTo(e.x, e.y - 20); cx.arc(e.x, e.y - 20, 66, e.ta - .9, e.ta + .9); cx.fill() }
    if (d.ai === "hop") { cx.fillStyle = "rgba(255,90,90,.25)"; cx.beginPath(); cx.ellipse(P.x, P.y, 30, 16, 0, 0, 6.283); cx.fill() }
  }
  const y = e.y - e.z, sq = wind ? .12 * Math.sin(T * 40) : e.st === "act" && d.ai === "hop" ? -.15 : Math.sin(e.anim * 6) * .04;
  const anim = e.st === "wind" || e.st === "act" ? "attack" : e.st === "chase" ? "move" : "idle", fr = e.st === "wind" ? { frame: e.t > .2 ? 0 : 1 } : e.st === "act" ? { frame: 2 } : {};
  if (e.dead) cx.globalAlpha = k;
  const o = Object.assign({ sq, white: e.flash > 0 || (wind && Math.floor(T * 16) % 2 === 0 && e.t < .25) }, fr);
  if (!drawSpr(e.type, anim, e.anim, e.x, y, e.face < 0, o)) drawFoeFallback(e, y, sq, o.white);
  cx.globalAlpha = 1;
  if (e.frozen > 0) { cx.fillStyle = "rgba(190,230,255,.35)"; cx.fillRect(e.x - e.r, y - e.h, e.r * 2, e.h) }
  if (e.stagger > 0) for (let i = 0; i < 3; i++) { const a = T * 6 + i * 2.1; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(e.x + Math.cos(a) * 14 - 2), Math.round(y - e.h - 8 + Math.sin(a) * 4), 4, 4) }
  if (!e.dead && e.hp < e.mhp) { const w = 36, x = Math.round(e.x - w / 2), yy = Math.round(y - e.h - 14); cx.fillStyle = "#241a3d"; cx.fillRect(x - 1, yy - 1, w + 2, 6); cx.fillStyle = "#ff6a7a"; cx.fillRect(x, yy, Math.max(0, w * e.hp / e.mhp), 4) }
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
    case "cactling": R(c2, -12, -42, 24, 40); R(c1, -10, -42, 20, 40); R(c1, -18, -30, 8, 6); R(c1, 10, -26, 8, 6); R(d.col2, -4, -48, 8, 6); R("#2a2236", -5, -32, 3, 4); R("#2a2236", 3, -32, 3, 4); break;
  }
  cx.restore();
}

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
// Three guardians per land, harder the higher they stand: the easiest on the L0 floor, the middle one on the L1 terrace, the
// hardest on the L2 summit (Frostpeak, the highest, holds two). tier: danger 1 to 5 (stars on the boss bar).
// Homes are in source pixels of the 1254 px map (x KS for world px).
// scol: claw slash colour, wcol/bcols: shockwave colours, pcol/spitSnd: spread shots, pool: lobbed puddles, minion: summons, dust: charge dust, spd: walk speed.
const BOSSES = [
  { id: "golem", n: "Cinder Golem", sub: "Warden of the Ash Gate", hx: 856 * KS, hy: 554 * KS, mhp: 1350, atk: 23, r: 46, h: 140, tier: 1, col: "#8a6a7a", col2: "#ffb86a", gold: 250, spd: .75, roar: .55, scol: "rgba(255,170,100,.9)", wcol: "rgba(255,170,90,.9)", bcols: ["#9c7a8c", "#ffb86a"], pool: { fill: "#c8502a", cols: ["#ffb86a", "#ff7a3a"], snd: "fireball-cast" } },
  { id: "forge", n: "Forgemaster", sub: "Smith of the Burning Terrace", hx: 1158 * KS, hy: 835 * KS, mhp: 1400, atk: 23, r: 50, h: 150, tier: 3, col: "#6a5a5a", col2: "#ff9a3a", gold: 1000, roar: .8, scol: "rgba(255,170,100,.9)" }, // js/newbosses.js
  { id: "dragon", n: "Inferno Dragon", sub: "Tyrant of Ashfall", hx: 1136 * KS, hy: 421 * KS, mhp: 2100, atk: 30, r: 58, h: 150, tier: 4, col: "#e0603a", col2: "#ffd27a", gold: 1600, roar: .7 },
  ...[[0, 0], [-150, 70], [150, 70]].map(([dx, dy], i) => ({ id: i ? "boar" + (i + 1) : "boar", n: "Thornback Boar", tn: "Thornback Boars", sub: "Terror of the Meadows", hx: 355 * KS + dx, hy: 543 * KS + dy, mhp: 600, atk: 20, r: 52, h: 100, tier: 1, col: "#a8784a", col2: "#8ac86a", gold: 90, spd: 1.3, roar: 1.1, sidekick: i ? 1 : 0, scol: "rgba(230,245,190,.9)", wcol: "rgba(190,230,140,.9)", bcols: ["#a8c878", "#d8c8a0"], pcol: "#9ad07a", spitSnd: "swing", dust: ["#b8d79a", "#d8c8a0"] })), // a pack of three (js/bosses.js)
  { id: "stag", n: "Storm Stag", sub: "Herald of the Meadow Storms", hx: 66 * KS, hy: 835 * KS, mhp: 2200, atk: 26, r: 52, h: 150, tier: 2, col: "#8ab0d0", col2: "#e8f6ff", gold: 500, spd: 1.2, roar: 1.2, scol: "rgba(200,235,255,.9)" }, // js/newbosses.js
  { id: "mushroom", n: "Mushroom King", sub: "Sovereign of Spores", hx: 108 * KS, hy: 415 * KS, mhp: 1300, atk: 22, r: 52, h: 130, tier: 3, col: "#b85a8a", col2: "#f2e6d0", gold: 1000, roar: .9 },
  { id: "scarab", tn: "Scarab Queen and King", n: "Scarab Queen", sub: "Jewel of the Dunes", hx: 624 * KS, hy: 828 * KS, mhp: 1100, atk: 24, r: 52, h: 110, tier: 2, col: "#3aa89a", col2: "#ffd27a", gold: 250, spd: 1.1, roar: 1.3, pcol: "#ffd27a", spitSnd: "sand-rumble", minion: "scorpion" },
  { id: "scarabking", n: "Scarab King", sub: "Consort of the Dunes", hx: 624 * KS + 150, hy: 828 * KS + 20, mhp: 1200, atk: 25, r: 52, h: 125, tier: 2, col: "#5a4ab8", col2: "#ffd27a", gold: 250, roar: 1, sidekick: 1 }, // fights beside the Queen (js/bosses.js)
  { id: "sandworm", n: "Dune Sandworm", sub: "Terror Beneath the Dunes", hx: 713 * KS, hy: 943 * KS, mhp: 1200, atk: 23, r: 50, h: 160, tier: 3, col: "#d89a5a", col2: "#7a4a3a", gold: 1000, roar: .6 },
  { id: "pharaoh", n: "Sand Pharaoh", sub: "King of the Living Coffins", hx: 762 * KS, hy: 1124 * KS, mhp: 1700, atk: 27, r: 46, h: 150, tier: 4, col: "#d8a83a", col2: "#3a8a7a", gold: 1600, roar: .9, scol: "rgba(255,215,140,.9)" }, // js/newbosses.js
  { id: "yeti", n: "Frost Yeti", sub: "Fury of Frostpeak", hx: 208 * KS, hy: 56 * KS, mhp: 1500, atk: 24, r: 54, h: 150, tier: 3, col: "#e8f2fa", col2: "#6a8ab8", gold: 1000, roar: .65 },
  { id: "wraith", n: "Frost Wraith", sub: "Whisper of the Peaks", hx: 434 * KS, hy: 71 * KS, mhp: 1600, atk: 27, r: 36, h: 160, tier: 4, col: "#bcd8f0", col2: "#8fd0ff", gold: 1600, spd: 1.1, roar: 1.5, scol: "rgba(210,240,255,.9)", pcol: "#cfeeff", spitSnd: "ice-shatter" },
  { id: "wraithclone", n: "Wraith Clone", sub: "Mirror of the Peaks", hx: 434 * KS, hy: 71 * KS, mhp: 1, atk: 27, r: 36, h: 160, tier: 4, col: "#bcd8f0", col2: "#ff9aa8", gold: 0, roar: 1.5, sidekick: 1, clone: 1 }, // the Wraith summons it when enraged (js/bosses.js)
  { id: "keys", n: "2011 Keys", sub: "Recovered from the Jupiter Tape", hx: 732 * KS, hy: 66 * KS, mhp: 2200, atk: 30, r: 44, h: 160, tier: 5, col: "#bfe8ff", col2: "#5ae0ff", gold: 2500, roar: 1.6, scol: "rgba(170,240,255,.9)" } // js/newbosses.js
];
let activeBoss = null, CINE = null; // CINE: the boss awakening cutscene in progress
// The boss controller, attacks, drawing and dev tools live in js/bosses.js.

/* ---------- Hub: buildings, NPCs, signs, chests ---------- */
const BUILD = [ // on the plaza's four grass plots; the fountain stands just north of the spawn point
  { img: "potion-shop", x: 3652, y: 3700, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "blacksmith", x: 4540, y: 3700, w: 320, h: 256, solid: [-150, -100, 300, 90] },
  { img: "inn", x: 3652, y: 4540, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "stall-2", x: 4450, y: 4300, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "stall-1", x: 4640, y: 4500, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "fountain", x: SPAWN.x, y: SPAWN.y - 50, w: 192, h: 192, solid: [-84, -90, 168, 84] }
];
BUILD.forEach(b => RECTS.push({ x: b.x + b.solid[0], y: b.y + b.solid[1], w: b.solid[2], h: b.solid[3] }));
const NPCS = [
  { id: "merchant", n: "Mira the Merchant", x: 3700, y: 3800, hair: "#e06b8b", out: "#7b5fbf", w: "staff", ac: "#c58bff", shop: "potions", lines: ["Potions brewed fresh every dawn!", "Press 1, 2 or 3 in battle to drink one."] },
  { id: "blacksmith", n: "Borin the Blacksmith", x: 4440, y: 3800, hair: "#2b1b17", out: "#c1474d", w: "axe", ac: "#ff7a5c", shop: "smith", lines: ["Sharper steel, tougher armour. Gold first, mind you."] },
  { id: "innkeeper", n: "Old Tam", x: 3560, y: 4020, hair: "#e8e8f0", out: "#3e9a6a", w: "mace", ac: "#ffd45c", shop: "inn", lines: ["Rest your bones, traveller. Your journey is written in my book."] },
  { id: "mystic", n: "Seren the Mystic", x: 4440, y: 4020, hair: "#9b6bd8", out: "#3b3b52", w: "staff", ac: "#c58bff", shop: "mystic", lines: ["Elixirs and heart crystals… for those who can pay."] },
  { id: "quest", n: "Quest Master Bram", x: 4240, y: 3990, hair: "#8a5a3a", out: "#5a6a8a", w: "spear", ac: "#8affd0", quest: true, lines: ["Work for the realm and I'll pay in gold and experience."] },
  { id: "sage", n: "Sage Elowen", x: 3930, y: 3990, hair: "#f2d16b", out: "#4a7fd0", w: "staff", ac: "#6fb4ff", lines: ["Twelve guardians hold the realm, three in every land. The higher one stands, the harder it fights.", "East: the Cinder Golem past the bridge, the Forgemaster on the terrace, the Inferno Dragon on the summit.", "West: the Thornback Boars, the Storm Stag, the Mushroom King. South: the Scarab Queen and King, the Sandworm, the Sand Pharaoh.", "North, on Frostpeak, the highest hill: the Frost Yeti, then the Frost Wraith and the 2011 Keys at the very top.", "Parry with Right Click, or time your slash into an attack. A perfect parry staggers anything.", "A guardian's shockwaves and shots hit you even mid-jump. Roll through them with Shift.", "Hold your attack to charge a heavy slash. The charge holds through a roll, and a parry spends it on a counter."] }
];
const SIGNS = [
  { x: 4240, y: 3200, n: "North: Frostpeak Highlands", d: "Yeti, Wraith, 2011 Keys · Danger ★★★ to ★★★★★" }, { x: 3340, y: 3780, n: "West: Whisperleaf Meadows", d: "Boars, Storm Stag, Mushroom King · Danger ★ to ★★★" },
  { x: 4850, y: 3780, n: "East: Ashfall Volcano", d: "Golem, Forgemaster, Dragon · Danger ★ to ★★★★ · Start here" }, { x: 4240, y: 4650, n: "South: Sunscar Dunes", d: "Scarabs, Sandworm, Pharaoh · Danger ★★ to ★★★★" }
];
const CHESTS = [];
for (const r of ["v", "g", "d", "s"]) { const rnd = seeded(r.charCodeAt(0) * 977); const tier = { v: 1, g: 2, d: 3, s: 4 }[r]; for (let i = 0; i < 4; i++) { const s = SPOTS[r][Math.floor(rnd() * SPOTS[r].length)]; if (s) CHESTS.push({ id: r + i, x: s[0] * 32 + 16, y: s[1] * 32 + 28, gold: 40 * tier + Math.floor(rnd() * 60 * tier), item: pick(["hp", "hp", "mp", tier > 2 ? "elixir" : "hp"]) }) } }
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
  const out = [];
  for (const b of BUILD) out.push({ y: b.y, d: () => { const im = IMG[b.img]; if (im && im.complete) cx.drawImage(im, Math.round(b.x - b.w / 2), Math.round(b.y - b.h + 10)) } });
  for (const n of NPCS) out.push({ y: n.y, d: () => { shadow(n.x, n.y, 12, .28); if (!drawSpr(n.id, "idle", T, n.x, n.y, P.x < n.x, {})) { cx.save(); cx.translate(n.x, n.y); cx.scale(2, 2); drawChar(cx, 0, 0, P.y > n.y + 10 ? 0 : P.x < n.x ? 2 : 3, false, { hair: n.hair, out: n.out, cape: false, w: n.w, ac: n.ac }, T + n.x); cx.restore() } } });
  if (typeof extrasDraw === "function") extrasDraw(out); // js/extras.js (ECONOMY)
  for (const s of SIGNS) out.push({ y: s.y, d: () => { const im = IMG.signpost; if (im.complete) cx.drawImage(im, s.x - 32, s.y - 60) } });
  for (const c of CHESTS) out.push({ y: c.y, d: () => { const open = me.chests.includes(c.id), im = IMG[open ? "chest-open" : "chest"]; if (im.complete) cx.drawImage(im, c.x - 32, c.y - 56); if (!open && Math.random() < .05) part({ x: c.x + rand(-20, 20), y: c.y - rand(20, 50), vy: -20, life: .8, size: 4, col: "#ffe27a", add: 1 }) } });
  return out;
}
const toastMsg = s => { if (window.UI) UI.toast(s) };
