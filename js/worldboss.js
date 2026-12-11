/* World bosses and the shared telegraph drawer (the BOSSES side; see OVERNIGHT-CONTRACT.md).
   - Threat: damage each player did to a boss in the last 8 s, fading out linearly. js/net.js picks targets by it.
   - bossWin: this player gets the kill (solo, or credited by the world server): loot through econ.bossLoot (js/craft.js).
   - bossTrack / bossMusic: the boss theme (boss-<id> for the six showcase bosses, boss-generic for the rest).
   - telegraph(b, o): the one danger-zone drawer every boss attack uses. A shape on the ground (circle, line or cone) fills
     from the inside over the warning time, flashes white on its last frames, and the boss's eye glints just before the
     hit. Plays sfx "telegraph". Visual only: damage still comes from the attack itself.
       o = { shape: "circle" | "line" | "cone", t: warning seconds, x, y,
             circle: r | line: ang, len, w (or x1, y1) | cone: ang, half (radians), r,
             col: "r,g,b", snd: 0 to stay quiet, glint: 0 for no eye flash, at: h => {} to move it each frame }
   Uses js/engine.js (cx, T), js/game.js (HAZ, snd) and js/bosses.js. Loaded after js/bosses.js, before js/net.js. */

/* ---------- Threat ---------- */
function threatOf(b, who) { const q = (b.lead.threat || {})[who]; return q ? q.v * Math.max(0, 1 - (T - q.at) / 8) : 0 }
function addThreat(b, who, n) { const th = (b.lead.threat ||= {}); th[who] = { v: threatOf(b, who) + n, at: T } }

/* ---------- Music ---------- */
const BOSS_MUSIC = { golem: "boss-golem", dragon: "boss-dragon", stag: "boss-stag", pharaoh: "boss-pharaoh", wraith: "boss-wraith", keys: "boss-keys", goose: "boss-goose", widow: "boss-widow", ashknight: "boss-ashknight", hierophant: "boss-hierophant" };
const bossTrack = b => BOSS_MUSIC[b.lead.id] || "boss-generic";
// The plain "boss" loop first: if the audio side has no file for the theme yet, that one keeps playing.
function bossMusic(b) { if (!window.UI) return; UI.music("boss"); UI.music(bossTrack(b)) }

/* ---------- The kill ---------- */
// This player won the fight (solo, or credited by the world server): progress, title, banner and loot.
function bossWin(lead) {
  for (const x of lead.team) me.bosses[x.id] = true;
  if (typeof econ !== "undefined" && econ && typeof econ.bossLoot === "function") econ.bossLoot(lead.id, { empowered: !!lead.emp, lv: lead.lv || 1, players: window.NET && NET.on ? Math.max(1, NET.hunters[lead.id] || 1) : 1 }); // empowered: a better roll; lv: the boss level (Monster Hunter pace: few parts, RPG's tables)
  else { dropLoot(P.x, P.y - 20, lead.team.reduce((s, x) => s + (x.gold || 0), 0)); if (me.items && me.items.elixir !== undefined) me.items.elixir++ } // before the crafting economy exists
  const left = BOSSES.filter(x => !me.bosses[x.id] && !x.sidekick).length, n = lead.tn || lead.n; me.title = left ? n.split(" ").pop() + " Slayer" : "Realm Savior";
  if (window.UI) { UI.banner("VICTORY", "#ffe27a", n + " defeated!"); UI.music("victory"); setTimeout(() => UI.music(), 7000); UI.save(); if (!left) setTimeout(() => UI.banner("The Realm is Saved!", "#ffe27a", "All sixteen guardians have fallen"), 3500) }
}

/* ---------- Telegraphs ---------- */
const edist = (x, y, px, py) => Math.hypot(px - x, (py - y) / .6); // distance on the squashed ground ellipse the telegraphs draw
const TG_COL = "255,70,70";
function telegraph(b, o) {
  const h = Object.assign({ kind: "tg", shape: "circle", x: b.x, y: b.y, r: 60, ang: 0, len: 300, w: 60, half: .6, col: TG_COL, from: b, glint: 1 }, o);
  h.t = 0; h.life = Math.max(.12, o.t ?? .6); h.bfx = { draw: drawTelegraph };
  HAZ.push(h);
  if (h.snd !== 0 && T - (telegraph.last || -9) > .12) { telegraph.last = T; snd("telegraph", { vol: .55 }) }
  return h;
}
// Draws one danger shape, k = how far the warning has filled (0-1), hot = its last frames (white).
// A dark rim under the coloured edge keeps it readable on any ground (lava, sand, snow).
function tgShape(h, k, hot) {
  const c = hot ? "255,255,255" : h.col || TG_COL; k = clamp(k, 0, 1);
  const edge = () => { cx.lineWidth = 6; cx.strokeStyle = "rgba(20,6,16,.55)"; cx.stroke(); cx.lineWidth = 3; cx.strokeStyle = `rgba(${c},.95)`; cx.stroke() };
  const base = `rgba(${c},.2)`, fill = `rgba(${c},${hot ? .7 : .42})`;
  cx.save();
  if (h.shape === "line") {
    const ang = h.x1 !== undefined ? Math.atan2(h.y1 - h.y, h.x1 - h.x) : h.ang, len = h.x1 !== undefined ? dist(h.x, h.y, h.x1, h.y1) : h.len;
    cx.translate(h.x, h.y); cx.rotate(ang);
    cx.fillStyle = base; cx.fillRect(0, -h.w / 2, len, h.w);
    cx.fillStyle = fill; cx.fillRect(0, -h.w / 2, len * k, h.w);
    cx.beginPath(); cx.rect(0, -h.w / 2, len, h.w); edge();
    cx.fillStyle = `rgba(${c},.95)`; for (let d = 40; d < len; d += 70) { cx.beginPath(); cx.moveTo(d, -6); cx.lineTo(d + 12, 0); cx.lineTo(d, 6); cx.fill() } // arrows: which way it goes
  } else if (h.shape === "cone") {
    cx.translate(h.x, h.y); cx.scale(1, .6);
    const sector = (r, a) => { cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, r, h.ang - h.half, h.ang + h.half); cx.closePath(); cx.fillStyle = a; cx.fill() };
    sector(h.r, base); sector(h.r * k, fill);
    cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, h.r, h.ang - h.half, h.ang + h.half); cx.closePath(); edge();
  } else if (h.shape === "ring") { // dangerous between r0 and r (a shockwave's path), safe in the middle
    cx.translate(h.x, h.y); cx.scale(1, .6);
    cx.beginPath(); cx.arc(0, 0, h.r, 0, 6.283); cx.arc(0, 0, h.r0, 0, 6.283, true); cx.fillStyle = `rgba(${c},${.2 + .3 * k})`; cx.fill("evenodd");
    cx.beginPath(); cx.arc(0, 0, h.r, 0, 6.283); edge(); cx.beginPath(); cx.arc(0, 0, h.r0, 0, 6.283); edge();
  } else {
    cx.translate(h.x, h.y); cx.scale(1, .6);
    cx.beginPath(); cx.arc(0, 0, h.r, 0, 6.283); cx.fillStyle = base; cx.fill();
    cx.beginPath(); cx.arc(0, 0, h.r * k, 0, 6.283); cx.fillStyle = fill; cx.fill();
    cx.beginPath(); cx.arc(0, 0, h.r, 0, 6.283); edge();
  }
  cx.restore();
}
function drawTelegraph(h) {
  if (h.at) h.at(h);
  const left = h.life - h.t, hot = left < .08;
  if (hot && h.glint && !h.gl && h.from && h.from.boss) { h.gl = 1; h.from.glint = .1 }
  tgShape(h, h.t / h.life, hot); return true;
}
// The eye glint: a white star on the boss's face, on the last frames before a hit.
function drawGlint(b, y) {
  if (!(b.glint > 0)) return; const e = b.cfg.eye || [.3, .8], x = b.x + b.face * b.r * e[0], ey = y - b.h * e[1], s = 10 + 24 * (b.glint / .1);
  cx.save(); cx.globalCompositeOperation = "lighter"; glowDot(x, ey, s * 1.6, "rgba(255,240,200,.5)");
  cx.fillStyle = "#ffffff"; cx.beginPath(); cx.moveTo(x - s, ey); cx.lineTo(x, ey - 3); cx.lineTo(x + s, ey); cx.lineTo(x, ey + 3); cx.closePath(); cx.fill();
  cx.beginPath(); cx.moveTo(x, ey - s * .7); cx.lineTo(x + 3, ey); cx.lineTo(x, ey + s * .7); cx.lineTo(x - 3, ey); cx.closePath(); cx.fill(); cx.restore();
}
function glowDot(x, y, r, col) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2) }
