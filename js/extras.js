// World extras: waystones (fast travel) and the plaza training dummy (owned by the ECONOMY side). Hooks: extrasDraw(out), extrasUpdate(dt), called from js/foes.js.

/* ---------- Waystones ---------- */
// One in the plaza and one near each boss arena, 520-760 px from the boss home (outside its 420 px wake range), on
// walkable ground that a walk from the boss home reaches and that is connected to the hub, with room to walk 80 px three or four
// ways from the arrival spot (found with stepOk/boxHits/REACH in headless Chrome).
const WAYS = [
  { id: "plaza", x: 3783, y: 3539 },
  { id: "golem", x: 5048, y: 3827 }, { id: "forge", x: 6877, y: 5135 }, { id: "dragon", x: 6669, y: 2798 },
  { id: "boar", x: 3039, y: 3787 }, { id: "stag", x: 1023, y: 4991 }, { id: "mushroom", x: 1426, y: 2951 },
  { id: "scarab", x: 3932, y: 4849 }, { id: "sandworm", x: 4098, y: 5952 }, { id: "pharaoh", x: 4706, y: 6639 },
  { id: "yeti", x: 1791, y: 990 }, { id: "wraith", x: 3363, y: 928 }, { id: "keys", x: 4142, y: 815 }
];
const WAY_FEE = 10, WAY_COL = "#5ff5e0";
WAYS.forEach(w => RECTS.push({ x: w.x - 12, y: w.y - 10, w: 24, h: 12 })); // the pillar's foot is solid
const wayName = w => { if (w.id === "plaza") return "Aurelia Plaza"; const b = BOSSES.find(x => x.id === w.id); return (b.base ? b.base.n : b.n).replace(/^Empowered /, "") };
const wayOn = w => !!(me.ways || {})[w.id];
// No travel while a guardian fights you.
const wayBlocked = () => !!(activeBoss && (activeBoss.state === "fight" || activeBoss.state === "intro")) || P.dead;
function travel(w) {
  if (wayBlocked()) return UI.toast("You cannot travel during a boss fight.");
  const fee = w.id === "plaza" ? 0 : WAY_FEE; if (me.gold < fee) return UI.toast("Not enough gold.");
  me.gold -= fee; closeShop();
  let x = w.x, y = w.y + 44; // stand just below the stone; search outward if that spot is blocked
  for (let r = 0; r < 120 && boxHits(x, y, 10, 8); r += 8) for (let a = 0; a < 6.28; a += .785) if (!boxHits(w.x + Math.cos(a) * (44 + r), w.y + Math.sin(a) * (44 + r), 10, 8)) { x = w.x + Math.cos(a) * (44 + r); y = w.y + Math.sin(a) * (44 + r); break }
  burst(P.x, P.y - 30, 18, [WAY_COL, "#ffffff"], 220, .5, 4);
  P.x = x; P.y = y; P.z = 0; P.vx = P.vy = 0; P.iframes = 1; CAM.x = P.x; CAM.y = P.y;
  snd("boss-teleport", { rate: 1.3, vol: .6 }); flash(.25, WAY_COL); ring(x, y - 20, 6, 70, WAY_COL, .45, 4); burst(x, y - 30, 22, [WAY_COL, "#ffffff"], 240, .6, 4);
  UI.toast("Travelled to " + wayName(w) + (fee ? ` (−${fee} gold)` : "")); UI.save();
}
// Travel list (any unlocked waystone, or the world map). Uses the shop overlay.
function openTravel(from) {
  paused = true; $("#shop").hidden = false; $("#loot").hidden = true; snd("ui-open"); const box = $("#shop .box"); box.classList.remove("wide");
  const blocked = wayBlocked();
  box.innerHTML = `<h3>Waystones</h3><p class="dim">${blocked ? "You cannot travel during a boss fight." : `Travel to any waystone you have found. ${WAY_FEE} gold, the plaza is free.`}</p><div class="ways">`
    + WAYS.map((w, i) => { const on = wayOn(w), here = w === from, b = BOSSES.find(x => x.id === w.id), reg = REGION[regAt(w.x, w.y)], fee = w.id === "plaza" ? 0 : WAY_FEE;
      return `<div class="wrow${on ? "" : " dim"}"><span class="wdot${on ? " on" : ""}"></span><div><b>${on ? wayName(w) : "???"}</b><br><small class="dim">${reg ? reg.n : ""}${b ? " · danger " + "★".repeat(b.tier) : ""}${on ? "" : " · not found yet"}</small></div>`
        + (here ? `<small class="dim">You are here</small>` : `<button class="btn" data-way="${i}" ${!on || blocked || me.gold < fee ? "disabled" : ""}>${fee ? fee + "g" : "Free"}</button>`) + `</div>` }).join("")
    + `</div><div class="row"><button class="btn ghost" id="wClose">Close</button></div>`;
  box.querySelectorAll("[data-way]").forEach(b => b.onclick = () => travel(WAYS[+b.dataset.way]));
  $("#wClose").onclick = closeShop;
}
function drawWay(w) {
  const on = wayOn(w), x = w.x, y = w.y, bob = Math.sin(T * 2.4 + w.x) * 3;
  shadow(x, y, 18, .35);
  if (on) { cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(x, y - 50, 46 + Math.sin(T * 3) * 4, "rgba(95,245,224,.22)"); cx.restore() }
  // dark stone pillar with a teal rune
  cx.fillStyle = "#0f0a1e"; cx.fillRect(x - 15, y - 10, 30, 10); cx.fillRect(x - 11, y - 58, 22, 50);
  cx.fillStyle = "#2a1f45"; cx.fillRect(x - 13, y - 9, 26, 7); cx.fillRect(x - 9, y - 56, 18, 47);
  cx.fillStyle = "#3a2c5a"; cx.fillRect(x - 9, y - 56, 5, 47);
  cx.fillStyle = on ? WAY_COL : "#4a3a6a"; cx.fillRect(x - 2, y - 48, 4, 14); cx.fillRect(x - 6, y - 42, 12, 3); cx.fillRect(x - 3, y - 30, 6, 3);
  // floating crystal
  const cy = y - 76 + bob; cx.fillStyle = "#0f0a1e"; cx.beginPath(); cx.moveTo(x, cy - 15); cx.lineTo(x + 10, cy); cx.lineTo(x, cy + 15); cx.lineTo(x - 10, cy); cx.fill();
  cx.fillStyle = on ? WAY_COL : "#5a4a7a"; cx.beginPath(); cx.moveTo(x, cy - 12); cx.lineTo(x + 7, cy); cx.lineTo(x, cy + 12); cx.lineTo(x - 7, cy); cx.fill();
  cx.fillStyle = on ? "#e8fffb" : "#8a7aaa"; cx.fillRect(x - 3, cy - 6, 3, 6);
  if (on && Math.random() < .08) part({ x: x + rand(-14, 14), y: y - rand(20, 80), vy: -rand(20, 40), life: rand(.6, 1.2), size: 2, col: WAY_COL, add: 1 });
}

/* ---------- Training dummy (plaza) ---------- */
// A FOES entry so every weapon, skill, burn and projectile hits it like a foe. Its hp is a property that never drops:
// each hit is recorded instead, and knockback is ignored. It never attacks or dies and gives no gold, kills or quest.
const DUMMY_AT = { x: 3742, y: 4140 }, DUMMY_HP = 1e9;
EDEF.dummy = { n: "Training Dummy", hp: DUMMY_HP, atk: 0, sp: 0, r: 18, h: 64, gold: 0, ai: "dummy", col: "#c9a46a", col2: "#6a4a30", parry: false, think: e => { e.x = DUMMY_AT.x; e.y = DUMMY_AT.y }, draw: drawDummy };
const DUMMY = { hits: [], last: 0, lastT: 0, wob: 0 };
function makeDummy() {
  const e = makeFoe("dummy", DUMMY_AT.x, DUMMY_AT.y); e.dummy = 1;
  Object.defineProperty(e, "hp", { get: () => DUMMY_HP, set: v => { const d = DUMMY_HP - v; if (d > 0) { const t = performance.now() / 1000; DUMMY.hits.push([t, d]); DUMMY.last = d; DUMMY.lastT = t; DUMMY.wob = 1 } } });
  for (const k of ["kx", "ky"]) Object.defineProperty(e, k, { get: () => 0, set: () => { } });
  return e;
}
// DPS over the last 5 s (over the time since the first hit while that is shorter); clears after 3 s with no hit.
function dummyDps() {
  const t = performance.now() / 1000; if (DUMMY.hits.length && t - DUMMY.lastT > 3) { DUMMY.hits = []; DUMMY.last = 0 }
  DUMMY.hits = DUMMY.hits.filter(h => t - h[0] <= 5); if (!DUMMY.hits.length) return 0;
  return DUMMY.hits.reduce((s, h) => s + h[1], 0) / Math.max(1, Math.min(5, t - DUMMY.hits[0][0]));
}
function drawDummy(e) {
  const x = e.x, y = e.y, w = Math.sin(T * 30) * 7 * DUMMY.wob, white = e.flash > 0;
  shadow(x, y, 16, .3);
  cx.save(); cx.translate(x, y); cx.rotate(w * .02);
  cx.fillStyle = "#0f0a1e"; cx.fillRect(-5, -52, 10, 52); cx.fillRect(-26, -50, 52, 9);
  cx.fillStyle = "#6a4a30"; cx.fillRect(-3, -50, 6, 50); cx.fillRect(-24, -48, 48, 5);
  cx.fillStyle = "#0f0a1e"; cx.beginPath(); cx.ellipse(0, -46, 17, 22, 0, 0, 6.283); cx.fill(); cx.beginPath(); cx.arc(0, -76, 12, 0, 6.283); cx.fill();
  cx.fillStyle = white ? "#ffffff" : "#c9a46a"; cx.beginPath(); cx.ellipse(0, -46, 14, 19, 0, 0, 6.283); cx.fill(); cx.beginPath(); cx.arc(0, -76, 9.5, 0, 6.283); cx.fill();
  cx.strokeStyle = white ? "#ffffff" : "#c84a4a"; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, -46, 9, 0, 6.283); cx.stroke(); cx.fillStyle = cx.strokeStyle; cx.fillRect(-2, -48, 4, 4);
  cx.fillStyle = "#6a4a30"; cx.fillRect(-14, -36, 28, 3); cx.fillRect(-4, -80, 3, 3); cx.fillRect(2, -80, 3, 3);
  cx.restore();
  // readout under its feet, away from the damage numbers that rise from its head
  const dps = dummyDps(), on = DUMMY.hits.length > 0;
  rr(x - 52, y + 10, 104, 36, 8, "#0f0a1ecc", on ? WAY_COL : "#4a3a6a", 2);
  txt(on ? "DPS " + Math.round(dps) : "Training Dummy", x, y + 28, on ? 15 : 12, on ? "#ffffff" : "#c8b8e8", "center");
  txt(on ? "Last hit " + DUMMY.last : "Hit me!", x, y + 42, 11, on ? "#ffe27a" : "#a89ab8", "center");
}

/* ---------- Hooks (js/foes.js) ---------- */
function extrasDraw(out) {
  for (const w of WAYS) if (Math.abs(w.x - CAM.x) < 1400 && Math.abs(w.y - CAM.y) < 1000) out.push({ y: w.y, d: () => drawWay(w) });
}
function extrasUpdate(dt) {
  if (!me.ways) me.ways = { plaza: 1 };
  if (!extrasUpdate.placed) { extrasUpdate.placed = 1; placeBosses() } // boss homes from the v2 layout (js/foes.js)
  DUMMY.wob = Math.max(0, DUMMY.wob - dt * 3);
  // the spawner drops far foes and a respawn clears them all: put the dummy back when the hero is near the plaza
  if (dist(P.x, P.y, DUMMY_AT.x, DUMMY_AT.y) < 1500 && !FOES.some(e => e.dummy)) FOES.push(makeDummy());
  if (P.dead) return;
  for (const w of WAYS) if (!me.ways[w.id] && dist(P.x, P.y, w.x, w.y) < 120) {
    me.ways[w.id] = 1; snd("loot"); UI.toast("Waystone found: " + wayName(w) + ". Use any waystone or the map (M) to travel.");
    ring(w.x, w.y - 50, 8, 90, WAY_COL, .5, 4); burst(w.x, w.y - 70, 26, [WAY_COL, "#ffffff"], 260, .7, 4); UI.save();
  }
}
