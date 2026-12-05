/* Eternal Realms foes and places: biome enemies, the four bosses, hub buildings, NPCs and chests. Uses js/engine.js and js/game.js. */

/* ---------- Reachability from the hub (tiles), used for spawns and chests ---------- */
const REACH = new Uint8Array(65536);
{
  const q = [128 * 256 + 128]; REACH[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i & 255, y = i >> 8; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 255 || ny > 255) continue; const j = ny * 256 + nx; if (!REACH[j] && ".=^".includes(TG[ny][nx])) { REACH[j] = 1; q.push(j) } } }
}
const SPOTS = { g: [], s: [], v: [], d: [] };
for (let y = 2; y < 254; y++) for (let x = 2; x < 254; x++) {
  if (!REACH[y * 256 + x] || TG[y][x] !== ".") continue;
  let ok = true; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (TG[y + dy][x + dx] !== ".") { ok = false; break }
  const r = RG[y][x]; if (ok && SPOTS[r] && Math.hypot(x - 128, y - 122) > 40) SPOTS[r].push([x, y]);
}
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- Enemies ---------- */
const EDEF = {
  slime: { n: "Slime", hp: 40, atk: 10, sp: 70, r: 17, h: 30, xp: 8, gold: 4, ai: "hop", col: "#86d49a", col2: "#4e9a6a" },
  sproutling: { n: "Sproutling", hp: 34, atk: 9, sp: 62, r: 14, h: 38, xp: 9, gold: 5, ai: "shoot", proj: "seed", col: "#d77a96", col2: "#f2e6d0" },
  frostwolf: { n: "Frost Wolf", hp: 52, atk: 13, sp: 125, r: 19, h: 36, xp: 11, gold: 6, ai: "lunge", col: "#d8e8f4", col2: "#7c94b8" },
  icesprite: { n: "Ice Sprite", hp: 36, atk: 11, sp: 70, r: 14, h: 50, xp: 10, gold: 6, ai: "shoot", proj: "ice", float: 1, col: "#bfe6ff", col2: "#6aa8e0" },
  skeleton: { n: "Skeleton", hp: 46, atk: 12, sp: 74, r: 15, h: 54, xp: 10, gold: 6, ai: "melee", col: "#efe6d6", col2: "#8a7a8c" },
  emberimp: { n: "Ember Imp", hp: 32, atk: 11, sp: 85, r: 13, h: 40, xp: 9, gold: 5, ai: "lob", float: 1, col: "#ff8a5a", col2: "#a83a4a" },
  scorpion: { n: "Scorpion", hp: 56, atk: 13, sp: 88, r: 19, h: 30, xp: 12, gold: 7, ai: "charge", col: "#e0a060", col2: "#8a4a3a" },
  cactling: { n: "Cactling", hp: 62, atk: 11, sp: 46, r: 16, h: 42, xp: 11, gold: 6, ai: "spike", col: "#7ab87a", col2: "#f0c8d8" }
};
const POOL = { v: ["skeleton", "emberimp", "skeleton"], g: ["slime", "sproutling", "slime"], s: ["frostwolf", "icesprite"], d: ["scorpion", "cactling"] };
const LVR = { v: [1, 5], g: [5, 10], d: [10, 15], s: [15, 20] };
let FOES = [];
function makeFoe(type, x, y, lvl) {
  const d = EDEF[type], m = 1 + .45 * (lvl - 1);
  const e = { type, d, lvl, x, y, hp: Math.round(d.hp * m), mhp: Math.round(d.hp * m), atk: d.atk * (1 + .3 * (lvl - 1)), r: d.r, h: d.h, hw: d.r * .6, hh: 8, st: "idle", t: rand(0, 2), cd: rand(1, 2.5), face: 1, flash: 0, kx: 0, ky: 0, frozen: 0, burn: 0, stagger: 0, z: 0, vz: 0, dead: false, anim: 0, wa: rand(0, 6.28), xp: Math.round(d.xp * (1 + .35 * (lvl - 1))), gold: Math.round(d.gold * (1 + .25 * (lvl - 1))) };
  e.onParry = perfect => foeParried(e, perfect); return e;
}
function spawner(dt) {
  spawner.t = (spawner.t || 0) - dt; if (spawner.t > 0) return; spawner.t = .8;
  FOES = FOES.filter(e => !(dist(e.x, e.y, P.x, P.y) > 1700 && e.st !== "dead"));
  const r = regAt(P.x, P.y); if (!SPOTS[r] || P.dead) return;
  const near = FOES.filter(e => !e.dead && dist(e.x, e.y, P.x, P.y) < 1200).length;
  if (near >= 8 || BOSSES.some(b => b.state === "fight")) return;
  for (let k = 0; k < 12; k++) {
    const [tx, ty] = pick(SPOTS[r]), x = tx * 32 + 16, y = ty * 32 + 24, d = dist(x, y, P.x, P.y);
    if (d < 520 || d > 1000) continue;
    if (BOSSES.some(b => dist(x, y, b.hx, b.hy) < 520)) continue;
    const [a, b] = LVR[r], lvl = clamp(a + Math.floor(Math.random() * (b - a + 1)), 1, 30), type = pick(POOL[r]);
    const n = type === "slime" || type === "skeleton" ? (Math.random() < .5 ? 2 : 1) : 1;
    for (let i = 0; i < n; i++) FOES.push(makeFoe(type, x + i * 30, y + i * 10, lvl));
    break;
  }
}
const allFoes = () => FOES.concat(BOSSES.filter(b => b.state === "fight" || b.state === "intro"));
function killFoe(e) {
  if (e.boss) return bossDie(e);
  e.dead = true; e.st = "dead"; e.deadT = .45; me.kills++;
  burst(e.x, e.y - e.h / 2, 18, [e.d.col, e.d.col2, "#ffffff"], 260, .6, 6, 200); ring(e.x, e.y, 4, 46, "#ffffff", .3, 4); smoke(e.x, e.y - 10, "#d8c8e0", .3);
  dropLoot(e.x, e.y, e.gold, e.xp); snd("enemy-die"); shake(.1);
}
function updFoes(dt) {
  spawner(dt);
  for (const e of FOES) {
    if (e.dead) { e.deadT -= dt; continue }
    let edt = dt; if (e.frozen > 0) { e.frozen -= dt; edt *= .3; if (Math.random() < .1) part({ x: e.x + rand(-e.r, e.r), y: e.y - rand(0, e.h), vy: -20, life: .5, size: 3, col: "#dff4ff" }) }
    e.flash -= dt; e.stagger -= dt; e.anim += edt;
    if (e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT || 0) - dt; if (Math.random() < .3) part({ x: e.x + rand(-e.r, e.r), y: e.y - rand(0, e.h), vy: -60, life: .4, size: 4, col: pick(["#ffd27a", "#ff8a3a"]), add: 1 }); if (e.burnT <= 0) { e.burnT = .5; dealDmg(e, .12, { kb: 0, stop: 0, ultGain: 0, noCounter: 1 }) } if (e.dead) continue }
    if (Math.abs(e.kx) + Math.abs(e.ky) > 5) { moveEnt(e, e.kx * dt, e.ky * dt); const k = Math.exp(-9 * dt); e.kx *= k; e.ky *= k }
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
    if (e.cd <= 0 && dp < want + 80) { e.st = "wind"; e.t = { shoot: .5, lunge: .45, melee: .5, lob: .6, charge: .6, spike: .6 }[d.ai]; e.ta = ang; e.tx = P.x; e.ty = P.y; e.face = P.x < e.x ? -1 : 1 }
    return;
  }
  if (e.st === "wind") {
    if (d.ai === "lunge" || d.ai === "charge") { e.ta = Math.atan2(P.y - e.y, P.x - e.x); e.face = Math.cos(e.ta) < 0 ? -1 : 1 }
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
      if (!e.hitDone && dp < 66 && Math.abs(angDiff(ang, e.ta)) < 1) { e.hitDone = true; hurtPlayer(e.atk, e) }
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
  if (!e.dead && e.hp < e.mhp) { const w = 36, x = Math.round(e.x - w / 2), yy = Math.round(y - e.h - 14); cx.fillStyle = "#241a3d"; cx.fillRect(x - 1, yy - 1, w + 2, 6); cx.fillStyle = "#ff6a7a"; cx.fillRect(x, yy, Math.max(0, w * e.hp / e.mhp), 4); cx.font = "bold 10px 'Pixelify Sans',monospace"; cx.fillStyle = "#fff"; cx.textAlign = "right"; cx.fillText(e.lvl, x - 3, yy + 5) }
}
function drawFoeFallback(e, y, sq, white) {
  const d = e.d, c1 = white ? "#ffffff" : d.col, c2 = white ? "#ffffff" : d.col2, x = Math.round(e.x), f = e.face;
  cx.save(); cx.translate(x, Math.round(y)); cx.scale(1 + sq, 1 - sq);
  const R = (c, a, b, w, h) => { cx.fillStyle = c; cx.fillRect(a, b, w, h) };
  switch (e.type) {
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

/* ---------- Bosses ---------- */
const BOSSES = [
  { id: "dragon", n: "Inferno Dragon", sub: "Tyrant of Ashfall", hx: 192 * 32, hy: 119 * 32, mhp: 950, atk: 16, r: 58, h: 150, scale: 1, lvl: 5, col: "#e0603a", col2: "#ffd27a", gold: 400, xp: 400, music: "boss" },
  { id: "mushroom", n: "Mushroom King", sub: "Sovereign of Spores", hx: 57 * 32, hy: 126 * 32, mhp: 1900, atk: 24, r: 52, h: 130, scale: 1, lvl: 10, col: "#b85a8a", col2: "#f2e6d0", gold: 800, xp: 900, music: "boss" },
  { id: "sandworm", n: "Dune Sandworm", sub: "Terror Beneath the Dunes", hx: 96 * 32, hy: 203 * 32, mhp: 3200, atk: 32, r: 50, h: 160, scale: 1, lvl: 15, col: "#d89a5a", col2: "#7a4a3a", gold: 1400, xp: 1800, music: "boss" },
  { id: "yeti", n: "Frost Yeti", sub: "Fury of Frostpeak", hx: 123 * 32, hy: 57 * 32, mhp: 5000, atk: 40, r: 54, h: 150, scale: 1, lvl: 20, col: "#e8f2fa", col2: "#6a8ab8", gold: 2400, xp: 3200, music: "boss" }
];
let activeBoss = null;
function resetBoss(b) { Object.assign(b, { x: b.hx, y: b.hy, hp: b.mhp, state: me.bosses[b.id] ? "gone" : "sleep", t: 0, cd: 1.5, act: null, face: -1, flash: 0, stagger: 0, inv: false, z: 0, vz: 0, dead: false, boss: true, phase: 1, anim: 0, hw: 26, hh: 10 }) }
BOSSES.forEach(b => { resetBoss(b); b.onParry = perfect => { b.stagger = perfect ? 1.6 : 1.1; if (b.act && b.act.melee) b.act = null; dealDmg(b, perfect ? 2 : 1, { kb: 0, stop: 0, noCounter: 1 }); popText(b.x, b.y - b.h - 20, "STAGGER", "#ffe27a", true) } });
function resetFoes() { FOES = []; PROJ.length = 0; HAZ.length = 0; BOSSES.forEach(resetBoss); activeBoss = null; if (window.UI) UI.music() }
function bossDie(b) {
  b.dead = true; b.state = "dying"; b.t = 2.2; b.act = null; me.bosses[b.id] = true; PROJ.length = 0; HAZ.length = 0;
  slowmo(2, .3); flash(.7, "#ffffff"); shake(.8); snd("boss-roar", { rate: .7 }); FOES.forEach(e => { if (!e.dead) killFoe(e) });
}
function updBosses(dt) {
  for (const b of BOSSES) {
    if (b.state === "gone") continue;
    b.flash -= dt; b.anim += dt; b.stagger -= dt;
    if (b.state === "dying") {
      b.t -= dt; if (Math.random() < .35) explode(b.x + rand(-60, 60), b.y - rand(0, b.h), rand(30, 60), 0, [b.col, b.col2, "#ffffff"], false);
      if (b.t <= 0) { b.state = "gone"; explode(b.x, b.y - b.h / 2, 160, 0, [b.col, b.col2, "#ffffff"], false); dropLoot(b.x, b.y, b.gold, b.xp); me.items.elixir++; activeBoss = null;
        const left = BOSSES.filter(x => !me.bosses[x.id]).length; me.title = left ? b.n.split(" ").pop() + " Slayer" : "Realm Savior";
        if (window.UI) { UI.banner("VICTORY", "#ffe27a", b.n + " defeated! +1 Elixir"); UI.music("victory"); setTimeout(() => UI.music(), 7000); UI.save(); if (!left) setTimeout(() => UI.banner("The Realm is Saved!", "#ffe27a", "All four guardians have fallen"), 3500) } }
      continue;
    }
    const dp = dist(b.x, b.y, P.x, P.y);
    if (b.state === "sleep") { if (dp < 420 && !P.dead) { b.state = "intro"; b.t = 1.8; activeBoss = b; snd("boss-roar"); shake(.6); if (window.UI) { UI.bossCard(b); UI.music("boss") } } continue }
    if (b.state === "intro") { b.t -= dt; if (Math.random() < .5) part({ x: b.x + rand(-80, 80), y: b.y, vy: -rand(40, 120), life: .8, size: 6, col: b.col2 }); if (b.t <= 0) b.state = "fight"; continue }
    if (dp > 1000 || P.dead) { if (!P.dead) toastMsg("The " + b.n + " lost interest…"); resetBoss(b); activeBoss = null; if (window.UI) UI.music(); continue }
    b.phase = b.hp < b.mhp / 2 ? 2 : 1;
    if (b.phase === 2 && !b.p2) { b.p2 = true; snd("boss-roar", { rate: .85 }); shake(.5); flash(.3, b.col); popText(b.x, b.y - b.h - 30, "ENRAGED!", "#ff7a5a", true) }
    if (b.stagger > 0) continue;
    if (b.z > 0 || b.vz) { b.vz -= 1400 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0 && b.vz < 0) { b.vz = 0; b.onLand && b.onLand() } }
    if (b.act) { if (BACT[b.act.k](b, b.act, dt)) { b.act = null; b.cd = (b.phase === 2 ? .55 : .9) + rand(0, .4) } continue }
    b.face = P.x < b.x ? -1 : 1;
    if (b.id !== "sandworm" || !b.under) { const want = 150; if (dp > want + 40) moveEnt(b, Math.cos(Math.atan2(P.y - b.y, P.x - b.x)) * 70 * dt * (b.phase === 2 ? 1.3 : 1), Math.sin(Math.atan2(P.y - b.y, P.x - b.x)) * 70 * dt) }
    b.cd -= dt;
    if (b.cd <= 0) { const k = chooseAct(b, dp); b.act = { k, t: 0, n: 0 } }
  }
}
function chooseAct(b, dp) {
  const p2 = b.phase === 2, close = dp < 140;
  const L = {
    dragon: close ? ["claw", "claw", "volley", "slam"] : p2 ? ["volley", "breath", "slam", "meteors", "volley"] : ["volley", "breath", "slam", "volley"],
    mushroom: close ? ["cap", "cap", "slamwave", "bounce"] : p2 ? ["spores", "slamwave", "summon", "bounce", "spiral"] : ["spores", "slamwave", "bounce", "summon"],
    sandworm: close ? ["tail", "burrow", "spit"] : p2 ? ["burrow", "spit", "sandwaves", "burrow"] : ["burrow", "spit", "spit", "tail"],
    yeti: close ? ["punch", "punch", "slamspikes", "charge"] : p2 ? ["charge", "boulder", "slamspikes", "blizzard", "boulder"] : ["charge", "boulder", "slamspikes"]
  }[b.id];
  let k = pick(L); if (k === b.lastK && L.length > 2) k = pick(L); b.lastK = k; return k;
}
function bproj(b, a, sp, o) { const x = b.x + Math.cos(a) * b.r * .6, y = b.y - b.h * .55; PROJ.push(Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kind: "orb", r: 10, life: 3, dmg: b.atk, reflect: true, from: b, col: b.col2, hits: new Set() }, o)) }
const aimP = b => Math.atan2(P.y - 28 - (b.y - b.h * .55), P.x - b.x);
function wave(b, sp, w, col, dmg, x, y) { HAZ.push({ kind: "wave", x: x ?? b.x, y: y ?? b.y, r: 10, sp, w, life: 1.6, t: 0, col, dmg: dmg ?? b.atk }) }
// Boss actions: each returns true when finished. a.t counts up, a.n counts steps.
const BACT = {
  // Dragon
  claw: (b, a, dt) => { a.t += dt; a.melee = a.t < .5; if (a.t > .5 && !a.hit) { a.hit = 1; const ang = Math.atan2(P.y - b.y, P.x - b.x); slashFx(b.x, b.y - 50, ang, 120, 2.2, "rgba(255,150,100,.9)", .25, 16); snd("swing-heavy", { rate: .7 }); if (dist(b.x, b.y, P.x, P.y) < 150) hurtPlayer(b.atk * 1.1, b) } return a.t > .9 },
  volley: (b, a, dt) => { a.t += dt; const n = b.phase === 2 ? 5 : 3; if (a.t > .55 + a.n * .25 && a.n < (b.phase === 2 ? 3 : 2)) { a.n++; const base = aimP(b); for (let i = 0; i < n; i++) bproj(b, base + (i - (n - 1) / 2) * .2, 260, { kind: "fire", r: 11, dmgMult: 1 }); snd("fireball-cast", { rate: .8 }); shake(.1) } return a.t > 1.4 },
  breath: (b, a, dt) => { a.t += dt; if (a.t < .8) { a.ang = aimP(b); return false } if (!a.s) { a.s = 1; snd("fire-breath", { vol: 1.2 }) } a.ang += Math.sign(angDiff(aimP(b), a.ang)) * .7 * dt; const hx = b.x + b.face * 50, hy = b.y - b.h * .6;
    for (let i = 0; i < 5; i++) { const q = a.ang + rand(-.3, .3), v = rand(320, 520); part({ x: hx, y: hy, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: rand(.35, .5), size: rand(8, 16), col: pick(["#ffd27a", "#ff8a3a", "#ff5a3a", "#fff2c0"]), drag: 2, grow: 26, add: 1 }) }
    const dp = dist(hx, hy, P.x, P.y - 20); if (dp < 260 && Math.abs(angDiff(Math.atan2(P.y - 20 - hy, P.x - hx), a.ang)) < .32 && P.z < 30) hurtPlayer(b.atk * .7, { x: hx, y: hy }, "unparryable"); return a.t > 2.1 },
  slam: (b, a, dt) => { if (!a.s) { a.s = 1; b.vz = 700; b.z = 1; a.tx = P.x; a.ty = P.y; HAZ.push({ kind: "mark", x: P.x, y: P.y, r: 90, life: 1, t: 0, col: "rgba(255,120,60,.45)" }); snd("jump", { rate: .5 }); b.onLand = () => { shake(.6); snd("boss-slam"); burst(b.x, b.y, 24, ["#9c7a8c", "#6d5466", "#ffd27a"], 300, .6, 6, 300); wave(b, 360, 22, "rgba(255,180,120,.9)"); if (b.phase === 2) setTimeout(() => wave(b, 300, 22, "rgba(255,180,120,.9)"), 350); if (dist(b.x, b.y, P.x, P.y) < 90 && P.z < 10) hurtPlayer(b.atk * 1.3, b, "area"); b.onLand = null } }
    a.t += dt; if (b.z > 0) { b.x = lerp(b.x, a.tx, 1 - Math.exp(-3 * dt)); b.y = lerp(b.y, a.ty, 1 - Math.exp(-3 * dt)) } return a.t > 1.8 },
  meteors: (b, a, dt) => { a.t += dt; if (a.t > .4 + a.n * .2 && a.n < 9) { a.n++; const x = P.x + rand(-160, 160), y = P.y + rand(-110, 110); HAZ.push({ kind: "mark", x, y, r: 60, life: .9, t: 0, col: "rgba(255,90,40,.5)", done: () => { explode(x, y, 60, 0, ["#ffd27a", "#ff8a3a", "#ff5a3a"], false); if (dist(x, y, P.x, P.y) < 62) hurtPlayer(b.atk, { x, y }, "area") } }) } return a.t > 2.8 },
  // Mushroom King
  cap: (b, a, dt) => BACT.claw(b, a, dt),
  slamwave: (b, a, dt) => { a.t += dt; if (a.t > .6 && a.n < (b.phase === 2 ? 3 : 2) && a.t > .6 + a.n * .5) { a.n++; shake(.4); snd("boss-slam", { rate: 1.2 }); wave(b, 300, 20, "rgba(220,170,255,.9)"); burst(b.x, b.y, 14, ["#d8a8e8", "#f2e6d0"], 220, .5, 6) } return a.t > 1.9 },
  spores: (b, a, dt) => { a.t += dt; if (a.t > .5 && !a.s) { a.s = 1; snd("spore-burst"); for (let i = 0; i < (b.phase === 2 ? 5 : 3); i++) { const tx = P.x + rand(-140, 140), ty = P.y + rand(-100, 100); PROJ.push({ lob: 1, sx: b.x, sy: b.y - 100, tx, ty, lt: 0, ld: 1, arc: 160, x: b.x, y: b.y, vx: 0, vy: 0, r: 10, kind: "orb", col: "#c8a8e8", life: 9, hits: new Set(), land: p => { HAZ.push({ kind: "pool", x: p.tx, y: p.ty, r: 70, life: 4.5, t: 0, tick: 0, dmg: b.atk * .45, fill: "#9a6ac8", cols: ["#c8a8e8", "#e8d8f8"] }); burst(p.tx, p.ty, 12, ["#c8a8e8", "#e8d8f8"], 160, .5, 6) } }) } } return a.t > 1.2 },
  summon: (b, a, dt) => { a.t += dt; if (a.t > .6 && !a.s) { a.s = 1; snd("spore-burst", { rate: .8 }); for (let i = 0; i < 3; i++) { const q = i * 2.1, x = b.x + Math.cos(q) * 120, y = b.y + Math.sin(q) * 80; if (walkable(x, y)) { FOES.push(makeFoe("sproutling", x, y, b.lvl - 2)); burst(x, y, 10, ["#c8a8e8", "#ffffff"], 160, .4, 4) } } } return a.t > 1.1 },
  bounce: (b, a, dt) => { if (b.z === 0 && !b.vz && a.n < 3 && (a.wait = (a.wait ?? .3) - dt) <= 0) { a.n++; b.vz = 520; b.z = 1; a.tx = P.x; a.ty = P.y; a.wait = .25; HAZ.push({ kind: "mark", x: P.x, y: P.y, r: 70, life: .75, t: 0, col: "rgba(200,140,255,.45)" }); b.onLand = () => { shake(.4); snd("boss-slam", { rate: 1.3 }); burst(b.x, b.y, 14, ["#d8a8e8", "#f2e6d0"], 220, .5, 6); if (dist(b.x, b.y, P.x, P.y) < 80 && P.z < 10) hurtPlayer(b.atk, b, "area"); if (b.phase === 2) wave(b, 280, 16, "rgba(220,170,255,.8)") } }
    if (b.z > 0) { b.x = lerp(b.x, a.tx, 1 - Math.exp(-4 * dt)); b.y = lerp(b.y, a.ty, 1 - Math.exp(-4 * dt)) } a.t += dt; return a.n >= 3 && b.z === 0 && a.t > 2.6 },
  spiral: (b, a, dt) => { a.t += dt; if (a.t > .4 && (a.nx = (a.nx || 0) - dt) <= 0) { a.nx = .09; a.n++; for (let i = 0; i < 3; i++) bproj(b, a.n * .35 + i * 2.094, 220, { kind: "orb", r: 9, col: "#d8a8e8" }) } return a.t > 2.4 },
  // Sandworm
  tail: (b, a, dt) => { a.t += dt; a.melee = a.t < .55; if (a.t > .55 && !a.hit) { a.hit = 1; slashFx(b.x, b.y - 40, 0, 150, 6.28, "rgba(240,200,140,.8)", .3, 18); snd("swing-heavy", { rate: .6 }); shake(.3); if (dist(b.x, b.y, P.x, P.y) < 160 && P.z < 10) hurtPlayer(b.atk, b) } return a.t > 1 },
  spit: (b, a, dt) => { a.t += dt; if (a.t > .5 + a.n * .3 && a.n < 3) { a.n++; const base = aimP(b), n = b.phase === 2 ? 7 : 5; for (let i = 0; i < n; i++) bproj(b, base + (i - (n - 1) / 2) * .17, 280, { kind: "orb", r: 9, col: "#e8c08a" }); snd("sand-rumble", { rate: 1.5, vol: .6 }) } return a.t > 1.6 },
  burrow: (b, a, dt) => { a.t += dt; if (!a.s) { a.s = 1; b.under = true; b.inv = true; snd("sand-rumble"); burst(b.x, b.y, 24, ["#f1d3a0", "#d9b07a"], 240, .6, 6, 300) }
    if (a.t < 2.2) { const ang = Math.atan2(P.y - b.y, P.x - b.x); moveEnt(b, Math.cos(ang) * 230 * dt, Math.sin(ang) * 230 * dt); if (Math.random() < .8) part({ x: b.x + rand(-20, 20), y: b.y, vy: -rand(40, 120), vx: rand(-40, 40), life: .5, size: 6, col: pick(["#f1d3a0", "#d9b07a"]), g: 300 }); return false }
    if (!a.m) { a.m = 1; a.tx = P.x; a.ty = P.y; HAZ.push({ kind: "mark", x: P.x, y: P.y, r: 80, life: .85, t: 0, col: "rgba(255,200,120,.5)" }) }
    if (a.t > 3.05 && !a.e) { a.e = 1; b.x = a.tx; b.y = a.ty; b.under = false; b.inv = false; shake(.6); snd("boss-slam"); burst(b.x, b.y, 30, ["#f1d3a0", "#d9b07a", "#ffffff"], 340, .7, 8, 400); if (dist(b.x, b.y, P.x, P.y) < 84 && P.z < 12) hurtPlayer(b.atk * 1.4, b, "area"); if (b.phase === 2) wave(b, 320, 18, "rgba(240,210,150,.9)") }
    return a.t > 3.7 },
  sandwaves: (b, a, dt) => { a.t += dt; if (a.t > .5 + a.n * .7 && a.n < 4) { a.n++; const ang = Math.atan2(P.y - b.y, P.x - b.x) + rand(-.3, .3); HAZ.push({ kind: "line", x: b.x, y: b.y, ang, d: 0, sp: 300, len: 220, life: 2.4, t: 0, dmg: b.atk * .8, cols: ["#f1d3a0", "#d9b07a"], fill: "rgba(232,190,130,.75)" }); snd("sand-rumble", { vol: .7 }) } return a.t > 3.4 },
  // Yeti
  punch: (b, a, dt) => BACT.claw(b, a, dt),
  charge: (b, a, dt) => { a.t += dt; if (a.t < .75) { a.ang = Math.atan2(P.y - b.y, P.x - b.x); b.face = Math.cos(a.ang) < 0 ? -1 : 1; return false } if (!a.s) { a.s = 1; snd("boss-roar", { rate: 1.3, vol: .6 }) }
    const bump = moveEnt(b, Math.cos(a.ang) * 560 * dt, Math.sin(a.ang) * 560 * dt); if (Math.random() < .8) part({ x: b.x, y: b.y, vx: rand(-60, 60), vy: -rand(40, 100), life: .5, size: 6, col: pick(["#ffffff", "#dfefff"]), g: 200 });
    if (!a.hit && dist(b.x, b.y, P.x, P.y) < b.r + 20) { a.hit = 1; if (hurtPlayer(b.atk * 1.2, b) === "parry") return true }
    if (bump) { shake(.6); snd("boss-slam"); b.stagger = 1.2; burst(b.x, b.y, 20, ["#ffffff", "#bfe6ff"], 260, .6, 6); return true } return a.t > 1.7 },
  boulder: (b, a, dt) => { a.t += dt; if (a.t > .7 && !a.s) { a.s = 1; bproj(b, aimP(b), 300, { kind: "orb", r: 20, col: "#dfefff", dmgMult: 1.2, dmg: b.atk * 1.3 }); snd("swing-heavy", { rate: .5 }) } if (b.phase === 2 && a.t > 1.3 && !a.s2) { a.s2 = 1; bproj(b, aimP(b), 340, { kind: "orb", r: 20, col: "#dfefff", dmg: b.atk * 1.3 }) } return a.t > 1.6 },
  slamspikes: (b, a, dt) => { a.t += dt; if (a.t > .7 && a.n < 3 && a.t > .7 + a.n * .35) { a.n++; shake(.4); snd("ice-shatter"); const R = 70 + a.n * 80, m = 8 + a.n * 5; for (let i = 0; i < m; i++) { const q = i / m * 6.283 + a.n * .3, x = b.x + Math.cos(q) * R, y = b.y + Math.sin(q) * R * .6; HAZ.push({ kind: "mark", x, y, r: 26, life: .5, t: 0, col: "rgba(170,220,255,.55)", done: () => { burst(x, y, 6, ["#ffffff", "#bfe6ff"], 160, .4, 4); part({ x, y: y - 10, life: .5, size: 20, col: "#cfeeff", kind: "txt", s: "▲" }); if (dist(x, y, P.x, P.y) < 30 && P.z < 10) hurtPlayer(b.atk * .9, { x, y }, "area") } }) } } return a.t > 2.1 },
  blizzard: (b, a, dt) => { a.t += dt; if (!a.s) { a.s = 1; snd("boss-roar"); shake(.5); wave(b, 420, 14, "rgba(220,240,255,.9)", b.atk * .6) } if (a.t > .5 && (a.nx = (a.nx || 0) - dt) <= 0 && a.t < 3) { a.nx = .16; const x = P.x + rand(-180, 180), y = P.y + rand(-130, 130); HAZ.push({ kind: "mark", x, y, r: 34, life: .7, t: 0, col: "rgba(170,220,255,.5)", done: () => { burst(x, y, 8, ["#ffffff", "#bfe6ff"], 180, .4, 4); if (dist(x, y, P.x, P.y) < 36 && P.z < 10) hurtPlayer(b.atk * .8, { x, y }, "area") } }) } return a.t > 3.3 }
};
function drawBoss(b) {
  if (b.state === "gone" || b.state === "sleep" && dist(b.x, b.y, CAM.x, CAM.y) > 1400) return;
  const a = b.act, wind = a && a.t > .3 && a.t < .6 && !b.under, sleeping = b.state === "sleep";
  if (b.under) { cx.fillStyle = "rgba(160,110,70,.5)"; cx.beginPath(); cx.ellipse(b.x, b.y, 40, 18, 0, 0, 6.283); cx.fill(); cx.fillStyle = "#d9b07a"; cx.fillRect(b.x - 24, b.y - 10 + Math.sin(T * 20) * 2, 48, 10); return }
  shadow(b.x, b.y, b.r * (1 - Math.min(.5, b.z / 300)), .3);
  if (a && a.k === "breath" && a.t < .8) { cx.fillStyle = "rgba(255,110,60,.25)"; cx.beginPath(); const hx = b.x + b.face * 50, hy = b.y - b.h * .6; cx.moveTo(hx, hy); cx.arc(hx, hy, 260, a.ang - .32, a.ang + .32); cx.fill() }
  if (a && a.k === "charge" && a.t < .75) { cx.strokeStyle = "rgba(255,90,90,.45)"; cx.lineWidth = b.r * 1.6; cx.beginPath(); cx.moveTo(b.x, b.y - 10); cx.lineTo(b.x + Math.cos(a.ang) * 600, b.y - 10 + Math.sin(a.ang) * 600); cx.stroke() }
  if (a && a.melee) { cx.fillStyle = "rgba(255,90,90,.28)"; cx.beginPath(); cx.ellipse(b.x, b.y, 150, 90, 0, 0, 6.283); cx.fill() }
  const y = b.y - b.z, white = b.flash > 0 || (wind && Math.floor(T * 14) % 2 === 0);
  const anim = sleeping ? "idle" : b.act ? (["volley", "breath", "spores", "spit", "boulder", "summon", "meteors", "blizzard", "sandwaves", "spiral"].includes(b.act.k) ? "special" : "attack") : "move";
  const sq = wind ? .06 * Math.sin(T * 30) : b.z > 0 ? -.1 : Math.sin(b.anim * 3) * .03;
  if (!drawSpr(b.id, anim, b.anim, b.x, y, b.face < 0, { sq, white, alpha: b.state === "dying" ? .6 + .4 * Math.sin(T * 30) : 1 })) drawBossFallback(b, y, sq, white);
  if (b.stagger > 0) for (let i = 0; i < 4; i++) { const q = T * 5 + i * 1.57; cx.fillStyle = "#ffe27a"; cx.fillRect(Math.round(b.x + Math.cos(q) * 30 - 3), Math.round(y - b.h - 10 + Math.sin(q) * 8), 6, 6) }
  if (sleeping && Math.floor(T * 2) % 2) { cx.font = "bold 18px 'Pixelify Sans',monospace"; cx.fillStyle = "#ffffff"; cx.textAlign = "center"; cx.fillText("z z", b.x + 40, y - b.h) }
}
function drawBossFallback(b, y, sq, white) {
  const c1 = white ? "#fff" : b.col, c2 = white ? "#fff" : b.col2, f = b.face, x = Math.round(b.x);
  cx.save(); cx.translate(x, Math.round(y)); cx.scale((1 + sq) * f, 1 - sq);
  const R = (c, a, q, w, h) => { cx.fillStyle = c; cx.fillRect(a, q, w, h) };
  switch (b.id) {
    case "dragon": { const fl = Math.sin(b.anim * 5) * 16; R(c1, -50, -70, 90, 46); R(c2, -40, -40, 70, 14); R(c1, 30, -110, 34, 44); R(c1, 52, -96, 30, 20); R("#fff2c0", 58, -100, 6, 6); R(c1, -90, -60, 44, 14); R(c1, -110, -50, 24, 10);
      cx.fillStyle = white ? "#fff" : "#a83a3a"; cx.beginPath(); cx.moveTo(-20, -80); cx.lineTo(-80, -150 - fl); cx.lineTo(10, -120 - fl * .6); cx.fill(); cx.beginPath(); cx.moveTo(0, -82); cx.lineTo(30, -160 - fl); cx.lineTo(50, -100); cx.fill();
      R(c1, -36, -26, 14, 26); R(c1, 14, -26, 14, 26); R(c2, 40, -112, 6, 10); R(c2, 50, -118, 6, 12); break }
    case "mushroom": R(c2, -26, -70, 52, 70); R(white ? "#fff" : "#e8d6c0", -22, -66, 44, 60); R(c1, -60, -120, 120, 54); R(c1, -48, -132, 96, 16); R("#f8e8f0", -40, -110, 14, 12); R("#f8e8f0", 10, -124, 16, 12); R("#f8e8f0", 34, -100, 12, 10); R("#2a2236", -12, -54, 6, 8); R("#2a2236", 8, -54, 6, 8); R("#2a2236", -6, -38, 14, 4); R(c2, -40, -50, 14, 8); R(c2, 26, -50, 14, 8); break;
    case "sandworm": for (let i = 4; i >= 0; i--) { const sw = Math.sin(b.anim * 3 + i * .7) * 8 * i; R(i % 2 ? c1 : white ? "#fff" : "#c88a4a", -26 + i * 2 + sw, -30 - i * 28, 52 - i * 4, 34) } R("#3a1a1a", -18, -170, 36, 26); R("#ffffff", -16, -168, 6, 8); R("#ffffff", 10, -168, 6, 8); R("#ffffff", -4, -150, 6, 8); break;
    case "yeti": R(c2, -46, -110, 92, 104); R(c1, -42, -118, 84, 104); R(c1, -64, -96, 24, 60); R(c1, 40, -96, 24, 60); R(white ? "#fff" : "#8aa0c0", -24, -104, 48, 30); R("#2a2236", -14, -96, 8, 8); R("#2a2236", 6, -96, 8, 8); R("#ffffff", -10, -82, 20, 6); R(c1, -30, -14, 22, 14); R(c1, 8, -14, 22, 14); break;
  }
  cx.restore();
}

/* ---------- Hub: buildings, NPCs, signs, chests ---------- */
const BUILD = [
  { img: "potion-shop", x: 3616, y: 3690, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "blacksmith", x: 4512, y: 3690, w: 320, h: 256, solid: [-150, -100, 300, 90] },
  { img: "inn", x: 3616, y: 4540, w: 256, h: 256, solid: [-110, -110, 220, 100] },
  { img: "stall-2", x: 4420, y: 4400, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "stall-1", x: 4680, y: 4560, w: 192, h: 128, solid: [-86, -50, 172, 44] },
  { img: "fountain", x: 4096, y: 3990, w: 192, h: 192, solid: [-84, -90, 168, 84] }
];
BUILD.forEach(b => RECTS.push({ x: b.x + b.solid[0], y: b.y + b.solid[1], w: b.solid[2], h: b.solid[3] }));
const NPCS = [
  { id: "merchant", n: "Mira the Merchant", x: 3720, y: 3720, hair: "#e06b8b", out: "#7b5fbf", w: "staff", ac: "#c58bff", shop: "potions", lines: ["Potions brewed fresh every dawn!", "Press 1, 2 or 3 in battle to drink one."] },
  { id: "blacksmith", n: "Borin the Blacksmith", x: 4380, y: 3720, hair: "#2b1b17", out: "#c1474d", w: "axe", ac: "#ff7a5c", shop: "smith", lines: ["Sharper steel, tougher armour. Gold first, mind you."] },
  { id: "innkeeper", n: "Old Tam", x: 3500, y: 4570, hair: "#e8e8f0", out: "#3e9a6a", w: "mace", ac: "#ffd45c", shop: "inn", lines: ["Rest your bones, traveller. Your journey is written in my book."] },
  { id: "mystic", n: "Seren the Mystic", x: 4420, y: 4440, hair: "#9b6bd8", out: "#3b3b52", w: "staff", ac: "#c58bff", shop: "mystic", lines: ["Elixirs and heart crystals… for those who can pay."] },
  { id: "sage", n: "Sage Elowen", x: 3930, y: 4090, hair: "#f2d16b", out: "#4a7fd0", w: "staff", ac: "#6fb4ff", lines: ["Four guardians hold the realm's crossings.", "The Inferno Dragon sleeps just past the east bridge. Start there.", "Then the Mushroom King in the west meadows, the Sandworm to the south, and the Frost Yeti in the north.", "Parry with Right Click, or time your slash into an attack. A perfect parry staggers anything.", "Space jumps over shockwaves. Shift dashes through anything."] }
];
const SIGNS = [
  { x: 4180, y: 3140, n: "North: Frostpeak Highlands", d: "Frost Yeti · Lv 15–20" }, { x: 3260, y: 3730, n: "West: Whisperleaf Meadows", d: "Mushroom King · Lv 5–10" },
  { x: 4930, y: 3730, n: "East: Ashfall Volcano", d: "Inferno Dragon · Lv 1–5 · Start here" }, { x: 4180, y: 4700, n: "South: Sunscar Dunes", d: "Dune Sandworm · Lv 10–15" }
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
  me.chests.push(c.id); snd("chest"); me.items[c.item]++; dropLoot(c.x, c.y - 10, c.gold, 0); flash(.15, "#ffe27a");
  burst(c.x, c.y - 20, 24, ["#ffe27a", "#ffffff"], 220, .6, 4); popText(c.x, c.y - 60, "+1 " + ITEMS[c.item].n, "#ffffff", true); if (window.UI) UI.save();
}
function worldDrawables() {
  const out = [];
  for (const b of BUILD) out.push({ y: b.y, d: () => { const im = IMG[b.img]; if (im && im.complete) cx.drawImage(im, Math.round(b.x - b.w / 2), Math.round(b.y - b.h + 10)) } });
  for (const n of NPCS) out.push({ y: n.y, d: () => { shadow(n.x, n.y, 12, .28); if (!drawSpr(n.id, "idle", T, n.x, n.y, P.x < n.x, {})) { cx.save(); cx.translate(n.x, n.y); cx.scale(2, 2); drawChar(cx, 0, 0, P.y > n.y + 10 ? 0 : P.x < n.x ? 2 : 3, false, { hair: n.hair, out: n.out, cape: false, w: n.w, ac: n.ac }, T + n.x); cx.restore() } } });
  for (const s of SIGNS) out.push({ y: s.y, d: () => { const im = IMG.signpost; if (im.complete) cx.drawImage(im, s.x - 32, s.y - 60) } });
  for (const c of CHESTS) out.push({ y: c.y, d: () => { const open = me.chests.includes(c.id), im = IMG[open ? "chest-open" : "chest"]; if (im.complete) cx.drawImage(im, c.x - 32, c.y - 56); if (!open && Math.random() < .05) part({ x: c.x + rand(-20, 20), y: c.y - rand(20, 50), vy: -20, life: .8, size: 4, col: "#ffe27a", add: 1 }) } });
  return out;
}
const toastMsg = s => { if (window.UI) UI.toast(s) };
