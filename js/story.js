/* Eternal Realms v2 story engine (the RPG stream, OVERNIGHT-V2.md). Defines one global: STORY. The words live in
   js/story-data.js (STORY_DATA): named NPCs, the main quest through the four provinces, side quests, lore tablets,
   cutscenes and bestiary lines. This file places NPCs and tablets in the world, runs the quests, the dialogue box, the
   letterboxed cutscenes, the objective tracker and the guide arrow.
   Uses js/engine.js, js/game.js (me, P), js/foes.js (NPCS, BOSSES, OUTPOSTS from WORLD), js/rpg.js (RPG).
   Hooks called by js/ui.js: STORY.init() on game start, STORY.tick(dt) every game frame (runs while paused too: it drives the
   dialogue), STORY.near() / STORY.interact(n) for F, STORY.drawables(list) for tablets, STORY.hud(s, W, H) for the tracker
   and arrow, STORY.cam() for the cutscene camera, STORY.busy() while a dialogue or cutscene is open, STORY.questsTab(el).
   Save: me.story = { main: step index, side: {id: {st: "on" | "done", got}}, read: {loreId: 1}, seen: {cutId: 1}, talked: {npcId: 1} }. */
const STORY = (() => {
  const D = typeof STORY_DATA !== "undefined" ? STORY_DATA : { outposts: [], npcs: [], main: [], side: [], lore: [], cutscenes: {}, bestiary: {} };
  // The data was written before the four new guardians had names: placeholder ids to the real ones (js/darkbosses.js).
  const BID = { meadow5: "goose", dune9: "widow", volcano13: "ashknight", frost19: "hierophant" };
  const bid = id => BID[id] || id;
  const fill = s => String(s || "").replace(/\{B:([a-z0-9]+)\}/g, (_, id) => RPG.bossName(bid(id))).replace(/\{hero\}/g, me.name || "Hero");
  const S = () => (me.story ||= { main: 0, side: {}, read: {}, seen: {}, talked: {} });
  const NPC = {}, LORE = [];
  let placed = false;

  /* ---------- Places ---------- */
  const outpost = id => (typeof OUTPOSTS !== "undefined" && OUTPOSTS.find(o => o.id === id)) || null;
  const bossOf = id => typeof BOSSES !== "undefined" && BOSSES.find(b => b.id === bid(id) && !b.sidekick);
  function placePos(id) {
    if (id === "aurelia") return { x: SPAWN.x, y: SPAWN.y, r: 700 };
    if (id === "ship") { if (typeof SHIP !== "undefined" && SHIP) return { x: SHIP.x, y: SHIP.y, r: 220 }; const k = bossOf("keys"); return k ? { x: k.hx, y: k.hy - 350, r: 220 } : null }
    const o = outpost(id); return o ? { x: o.x, y: o.y, r: 320 } : null;
  }
  const free = (x, y) => { if (typeof boxHits !== "function" || !boxHits(x, y, 12, 10)) return [x, y]; for (let r = 16; r < 260; r += 16) for (let a = 0; a < 6.28; a += .5) { const tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r; if (!boxHits(tx, ty, 12, 10)) return [tx, ty] } return [x, y] };
  // Named NPCs join the world's NPC list (js/foes.js draws them and F finds them); those already there get the new lines.
  function place() {
    if (placed || typeof NPCS === "undefined" || typeof SPAWN === "undefined") return; placed = true;
    const byAt = {};
    for (const d of D.npcs) {
      NPC[d.id] = d; const have = NPCS.find(n => n.id === d.id);
      if (have) { have.n = d.n; have.lines = d.lines.map(fill); have.story = d; continue }
      const k = (byAt[d.at] = (byAt[d.at] || 0) + 1), base = d.at === "aurelia" ? { x: SPAWN.x, y: SPAWN.y } : outpost(d.at); if (!base) continue;
      const a = k * 2.4 + (d.at === "aurelia" ? .6 : 0), r = d.at === "aurelia" ? 260 + (k % 3) * 90 : 110 + k * 30;
      const [x, y] = free(base.x + Math.cos(a) * r, base.y + Math.sin(a) * r * .7);
      const lk = d.look || {};
      NPCS.push({ id: d.id, n: d.n, x: Math.round(x), y: Math.round(y), hair: lk.hair || "#5a5066", out: lk.out || "#3a3450", w: "staff", ac: lk.ac || "#c8a0ff", lines: d.lines.map(fill), story: d });
    }
    // Lore tablets: beside a guardian's clearing (on the side toward the city), at an outpost, or in Aurelia.
    let i = 0;
    for (const l of D.lore) {
      i++; let x, y; const b = bossOf(l.near), o = outpost(l.near);
      if (b) { const a = Math.atan2(SPAWN.y - b.hy, SPAWN.x - b.hx) + ((i % 3) - 1) * .5; x = b.hx + Math.cos(a) * 680; y = b.hy + Math.sin(a) * 680 }
      else if (o) { x = o.x + 150 * Math.cos(i * 1.7); y = o.y + 110 * Math.sin(i * 1.7) }
      else { x = SPAWN.x + 380 * Math.cos(i * 2.1); y = SPAWN.y + 300 * Math.sin(i * 2.1) }
      [x, y] = free(x, y); LORE.push(Object.assign({}, l, { x: Math.round(x), y: Math.round(y) }));
    }
  }

  /* ---------- Dialogue box and cutscenes ---------- */
  const box = document.getElementById("dlg");
  let Q = null; // { lines: [{who, say, cam}], i, cine, done, t }
  function open(lines, o = {}) {
    if (!lines || !lines.length) { if (o.done) o.done(); return }
    Q = { lines: lines.map(l => typeof l === "string" ? { who: o.who || null, say: l } : l), i: 0, cine: !!o.cine, done: o.done, t: 0, title: o.title };
    paused = true; snd("ui-open"); show();
  }
  const whoName = w => w === "hero" ? me.name : w ? (NPC[w] ? NPC[w].n : (typeof NPCS !== "undefined" && (NPCS.find(n => n.id === w) || {}).n) || fill(w)) : "";
  function show() {
    if (!box) return; const l = Q.lines[Q.i];
    box.hidden = false; box.classList.toggle("cine", Q.cine);
    box.querySelector("b").textContent = Q.title && Q.i === 0 && !l.who ? Q.title : whoName(l.who);
    box.querySelector("p").textContent = fill(l.say);
    box.querySelector("small").textContent = (TOUCH.on ? "Tap" : "F / click") + (Q.i < Q.lines.length - 1 ? " to continue" : " to close");
    portrait(box.querySelector("canvas"), l.who);
    Q.t = 0; Q.camT = camOf(l.cam || (Q.cine && l.who && l.who !== "hero" ? "npc:" + l.who : null));
  }
  function next() {
    if (!Q) return; snd("ui-click");
    if (++Q.i < Q.lines.length) return show();
    const done = Q.done; Q = null; if (box) box.hidden = true; paused = !$("#menu").hidden || !$("#shop").hidden; if (done) done();
  }
  if (box) box.addEventListener("pointerdown", e => { e.preventDefault(); next() });
  function camOf(c) {
    if (!c) return null; const [k, id] = c.split(":");
    if (k === "hero") return null;
    if (k === "boss") { const b = bossOf(id); return b ? { x: b.hx, y: b.hy - 60 } : null }
    if (k === "npc") { const n = typeof NPCS !== "undefined" && NPCS.find(q => q.id === id); return n ? { x: n.x, y: n.y - 40 } : null }
    if (k === "place") { const p = placePos(id); return p ? { x: p.x, y: p.y } : null }
    return null;
  }
  // Placeholder portraits until ART-WORLD's arrive: a hooded bust in the NPC's colours. A real portrait is
  // assets/sprites/portraits/<npcId>.png (64 x 64, 1 art px = 1 px) and its id listed in PORTRAITS (no list, no 404s).
  const PORTRAITS = ["keeper", "stargazer", "warden", "innkeeper", "merchant", "blacksmith", "mystic", "quest", "sage", "child", "cat", "hunter", "crier", "miller", "lamplighter", "caravan", "pell", "glassdiver", "forewoman", "cole", "captain", "lodge"], PIMG = {};
  for (const p of PORTRAITS) PIMG[p] = Object.assign(new Image(), { src: "assets/sprites/portraits/" + p + ".png" }); // preload, so the first line has its portrait
  function portrait(c, who) {
    const g = c.getContext("2d"), W = c.width; g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, W);
    if (!who) { g.fillStyle = "#c8a0ff"; g.fillRect(W / 2 - 3, W / 2 - 12, 6, 24); g.fillRect(W / 2 - 12, W / 2 - 3, 24, 6); return }
    const im = PORTRAITS.includes(who) && (PIMG[who] || (PIMG[who] = Object.assign(new Image(), { src: "assets/sprites/portraits/" + who + ".png" })));
    if (im && im.complete && im.naturalWidth) { g.drawImage(im, 0, 0, W, W); return }
    const n = (typeof NPCS !== "undefined" && NPCS.find(q => q.id === who)) || {}, lk = (NPC[who] && NPC[who].look) || {};
    const out = who === "hero" ? "#3a3450" : lk.out || n.out || "#3a3450", hair = who === "hero" ? "#2a2433" : lk.hair || n.hair || "#5a5066", ac = who === "hero" ? "#c8a0ff" : lk.ac || n.ac || "#c8a0ff", u = W / 16;
    const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x * u, y * u, w * u, h * u) };
    R("#1a1230", 0, 0, 16, 16); R(out, 2, 11, 12, 5); R(hair, 4, 3, 8, 8); R("#e8c8b0", 5, 6, 6, 5); R(hair, 4, 3, 8, 3); R(hair, 4, 6, 1, 5); R(hair, 11, 6, 1, 5);
    R("#1a1230", 6, 8, 1, 1); R("#1a1230", 9, 8, 1, 1); R(ac, 7, 12, 2, 2);
  }

  /* ---------- Quests ---------- */
  const step = () => D.main[S().main] || null;
  function target(q) {
    const t = q && q.target; if (!t) return null;
    if (t.npc) { const n = typeof NPCS !== "undefined" && NPCS.find(x => x.id === t.npc); return n ? { x: n.x, y: n.y, n: whoName(t.npc) } : null }
    if (t.boss) { const b = bossOf(t.boss); return b ? { x: b.hx, y: b.hy, n: RPG.bossName(bid(t.boss)) } : null }
    if (t.place) { const p = placePos(t.place), o = outpost(t.place); return p ? { x: p.x, y: p.y, n: t.place === "aurelia" ? "Aurelia" : t.place === "ship" ? "???" : o ? o.n : t.place } : null }
    if (t.lore) { const l = LORE.find(x => x.id === t.lore); return l ? { x: l.x, y: l.y, n: l.n } : null }
    return null;
  }
  const bossDone = id => { const c = RPG.canon(bid(id)); return !!((me.shards && c in me.shards) || (me.bosses && me.bosses[bid(id)])) };
  function met(d) {
    if (!d) return false;
    if (d.kill) return bossDone(d.kill);
    if (d.reach) { const p = placePos(d.reach); return !!p && (d.reach === "aurelia" ? regAt(P.x, P.y) === "h" || dist(P.x, P.y, p.x, p.y) < p.r : dist(P.x, P.y, p.x, p.y) < p.r) }
    if (d.read) return !!S().read[d.read];
    if (d.level) return (me.lv || 1) >= d.level;
    return false; // talk: done when talking (interact)
  }
  // Balance pass (11 Dec): quest XP in story-data.js x0.6, so a hero who clears about half the camps meets each guardian at its level.
  const QXP = .6;
  function reward(r, title) {
    if (!r) return; r = Object.assign({}, r, r.xp ? { xp: Math.round(r.xp * QXP) } : {}); if (r.gold) { me.gold += r.gold } if (r.xp) RPG.gainXp(r.xp); if (r.item && me.items[r.item] !== undefined) me.items[r.item]++;
    UI.toast(`${title}: ${[r.gold && `+${r.gold} gold`, r.xp && `+${r.xp} XP`, r.item && "+1 " + ITEMS[r.item].n].filter(Boolean).join(" · ")}`, 3500);
  }
  function advance() {
    const q = step(); if (!q) return; const s = S();
    s.main++; snd("quest"); reward(q.reward, "Quest complete");
    const nx = step();
    const go = () => { if (nx) { UI.banner(fill(nx.title), "#8affd0", fill(nx.obj)); if (nx.start) cut(nx.start) } else UI.banner("To be continued…", "#5ae0ff", "The ship waits for a key that fits") };
    if (q.end) cut(q.end, go); else go();
    UI.save();
  }
  function cut(id, done) { const c = D.cutscenes[id]; if (!c || S().seen[id]) { if (done) done(); return } S().seen[id] = 1; open(c, { cine: true, done }) }
  // Side quests
  const sideOf = id => D.side.find(q => q.id === id);
  const sideOpen = q => !q.after || S().main > D.main.findIndex(m => m.id === q.after);
  function sideProg(q) {
    const st = S().side[q.id]; if (!st || st.st !== "on") return null; const n = q.need;
    if (n.kill) return { got: Math.min(st.got || 0, n.n), n: n.n };
    if (n.mat) return { got: Math.min(econ.count(n.mat), n.n), n: n.n };
    if (n.read) return { got: S().read[n.read] ? 1 : 0, n: 1 };
    if (n.boss) return { got: st.got ? 1 : 0, n: 1 };
    if (n.talk) return { got: st.got ? 1 : 0, n: 1 };
    return { got: 0, n: 1 };
  }
  RPG.on((k, a) => {
    for (const q of D.side) { const st = S().side[q.id]; if (!st || st.st !== "on") continue;
      if (k === "kill" && q.need.kill && a.type === q.need.kill && (!q.need.prov || (a.prov || regAt(a.x, a.y)) === q.need.prov)) st.got = (st.got || 0) + 1;
      if (k === "boss" && q.need.boss && RPG.canon(bid(q.need.boss)) === a) st.got = 1 }
  });

  /* ---------- Talking ---------- */
  function talk(n) {
    const d = NPC[n.id], s = S(), q = step(); s.talked[n.id] = 1;
    // Main quest: the step that waits for this NPC, or what they say about the current step.
    if (q && q.done && q.done.talk === n.id) { open((d && d.talk && d.talk[q.id]) || [{ who: n.id, say: "…" }], { who: n.id, done: advance }); return true }
    // Side quests: turn in, then offer.
    for (const sq of D.side) {
      const st = s.side[sq.id];
      if (st && st.st === "on" && sq.need.talk === n.id && !st.got) { st.got = 1; open([{ who: n.id, say: "Ah. So they sent you. Tell them I heard." }], { who: n.id }); return true }
      if (sq.giver !== n.id) continue;
      if (st && st.st === "on") { const p = sideProg(sq);
        if (p && p.got >= p.n) { if (sq.need.mat) me.inv.mats[sq.need.mat] -= sq.need.n; st.st = "done"; open(sq.doneLines || ["Thank you."], { who: n.id, done: () => { reward(sq.reward, sq.title); UI.save() } }); return true }
        open([{ who: n.id, say: sq.obj + (p ? ` (${p.got}/${p.n})` : "") }], { who: n.id }); return true }
      if (!st && sideOpen(sq)) { open(sq.offer || [sq.obj], { who: n.id, done: () => { s.side[sq.id] = { st: "on", got: 0 }; UI.banner(fill(sq.title), "#ffe27a", "Side quest · " + fill(sq.obj)); snd("ui-open"); UI.save() } }); return true }
    }
    if (n.shop || n.quest) return false; // shops and the bounty board keep their own screens
    const lines = d && d.talk && q && d.talk[q.id] || null;
    open(lines || [pick(n.lines || ["…"])], { who: n.id }); return true;
  }
  function read(l) {
    const s = S(), first = !s.read[l.id]; s.read[l.id] = 1;
    open([{ who: null, say: l.text }], { title: l.n, done: () => { if (first) { RPG.gainXp(RPG.foeXp(Math.max(1, RPG.lv)) * 3, P.x, P.y); UI.save() } } });
  }
  // The closest story thing for F (tablets; NPCs come from js/foes.js nearestThing).
  function near() { let best = null, bd = 70; for (const l of LORE) { const d = dist(P.x, P.y, l.x, l.y); if (d < bd) { bd = d; best = { k: "lore", o: l, d } } } return best }
  function interact(n) { if (n.k === "lore") { read(n.o); return true } if (n.k === "npc" && (NPC[n.o.id] || n.o.story || pendingTalk(n.o.id))) return talk(n.o); return false }
  const pendingTalk = id => { const q = step(); return (q && q.done && q.done.talk === id) || D.side.some(sq => sq.giver === id || sq.need.talk === id) };

  /* ---------- Per frame ---------- */
  function tick(dt) {
    place();
    if (Q) { Q.t += dt; if (Q.t > .15 && (actTap("interact") || tapped("jump") || MOUSE.lp || (Q.cine && Q.t > 9))) next(); return }
    if (paused) return;
    const q = step(); if (q && q.done && !q.done.talk && met(q.done)) advance();
    if (S().main === 0 && !S().seen.__start) { S().seen.__start = 1; if (q && q.start) cut(q.start) }
  }
  function drawables(list) {
    for (const l of LORE) list.push({ y: l.y, d: () => {
      const x = Math.round(l.x), y = Math.round(l.y), rd = S().read[l.id];
      shadow(x, y, 16, .35); cx.fillStyle = "#2a2433"; cx.fillRect(x - 12, y - 34, 24, 34); cx.fillStyle = "#4a4152"; cx.fillRect(x - 10, y - 32, 20, 30); cx.fillStyle = "#1a1230"; cx.fillRect(x - 12, y - 36, 24, 3);
      cx.fillStyle = rd ? "#6e6478" : `rgba(200,160,255,${.6 + .4 * Math.sin(T * 3)})`; cx.fillRect(x - 2, y - 26, 4, 14); cx.fillRect(x - 6, y - 22, 12, 4);
      if (!rd && Math.random() < .08) part({ x: x + rand(-8, 8), y: y - rand(10, 30), vy: -25, life: .8, size: 2, col: "#c8a0ff", add: 1 });
    } });
    RPG.drawGrave && list.push({ y: me.grave ? me.grave.y : 0, d: RPG.drawGrave });
  }

  /* ---------- HUD: objective tracker and guide arrow ---------- */
  function goal(main) { // what the arrow points at: the Remnant first, then the main quest (main: the quest target only)
    if (me.grave && !main) return { x: me.grave.x, y: me.grave.y, n: "Your Remnant", col: "#c8a0ff" };
    const t = target(step()); return t ? Object.assign(t, { col: "#8affd0" }) : null;
  }
  function hud(s, W, H, top) {
    if (!(typeof OPT === "undefined" || OPT.guide !== false)) return;
    const q = step(), sides = D.side.filter(x => (S().side[x.id] || {}).st === "on").slice(0, 2), x0 = 14; let y = top;
    const rowH = 18, rows = [];
    if (q) rows.push([q.title, "#8affd0", 14], [fill(q.obj), "#ffffff", 12]); else if (D.main.length) rows.push(["Main quest complete", "#5ae0ff", 14]);
    for (const sq of sides) { const p = sideProg(sq); rows.push([sq.title + (p ? `  ${p.got}/${p.n}` : ""), "#ffe27a", 12]) }
    if (rows.length) { rr(x0, y, 300, rows.length * rowH + 14, 8, "#241a3dd9", "#0f0a1e", 2); rows.forEach((r, i) => txt(r[0].length > 44 ? r[0].slice(0, 43) + "…" : r[0], x0 + 12, y + 20 + i * rowH, r[2], r[1])) }
    // Guide arrow: at the screen edge toward the goal, or a marker bobbing over it when it is on screen.
    const g = goal(); if (!g || P.dead) return;
    const [vx, vy, vw, vh] = camView(), sx = (g.x - vx) / vw * W / s, sy = (g.y - vy) / vh * H / s, d = Math.round(dist(P.x, P.y, g.x, g.y) / 32);
    const on = sx > 20 && sx < W / s - 20 && sy > 60 && sy < H / s - 20;
    if (on) { const by = sy - 70 + Math.sin(T * 4) * 5; cx.fillStyle = "#0f0a1e"; cx.beginPath(); cx.moveTo(sx - 10, by - 12); cx.lineTo(sx + 10, by - 12); cx.lineTo(sx, by + 2); cx.fill(); cx.fillStyle = g.col; cx.beginPath(); cx.moveTo(sx - 7, by - 10); cx.lineTo(sx + 7, by - 10); cx.lineTo(sx, by - 1); cx.fill(); return }
    const cxs = W / s / 2, cys = H / s / 2, a = Math.atan2(sy - cys, sx - cxs), ax = cxs + Math.cos(a) * (cxs - 70), ay = clamp(cys + Math.sin(a) * (cys - 70), 170, H / s - 130);
    cx.save(); cx.translate(ax, ay); cx.rotate(a); cx.fillStyle = "#0f0a1e"; cx.beginPath(); cx.moveTo(22, 0); cx.lineTo(-10, -14); cx.lineTo(-4, 0); cx.lineTo(-10, 14); cx.fill();
    cx.fillStyle = g.col; cx.globalAlpha = .75 + .25 * Math.sin(T * 5); cx.beginPath(); cx.moveTo(17, 0); cx.lineTo(-7, -10); cx.lineTo(-2, 0); cx.lineTo(-7, 10); cx.fill(); cx.restore(); cx.globalAlpha = 1;
    txt(g.n + " · " + d + " m", ax, ay + 30, 12, g.col, "center");
  }

  /* ---------- Quest log (pause menu) ---------- */
  function questsTab(m) {
    const s = S(), q = step(), acts = ["Prologue", "Whisperleaf Meadows", "Sunscar Dunes", "Ashfall Volcano", "Frostpeak Highlands", "Beyond the Peaks"];
    let h = "<h4>Main quest</h4>";
    h += q ? `<div class="jent"><div class="jbody"><b style="color:#8affd0">${q.title}</b> <small class="dim">· ${acts[q.act] || ""}</small><p class="jtip">${fill(q.log)}</p><small>${fill(q.obj)}</small></div></div>` : `<p class="dim">The main quest is done… for now.</p>`;
    const done = D.main.slice(0, s.main).reverse();
    if (done.length) h += `<details><summary class="dim">Completed (${done.length})</summary>${done.map(x => `<div class="row"><span>✔ ${x.title}</span><small class="dim">${acts[x.act] || ""}</small></div>`).join("")}</details>`;
    const sides = D.side.filter(x => s.side[x.id]);
    h += "<h4>Side quests</h4>" + (sides.length ? sides.map(x => { const st = s.side[x.id], p = sideProg(x); return `<div class="row"><span>${st.st === "done" ? "✔ " : ""}<b>${x.title}</b><br><small class="dim">${fill(st.st === "done" ? x.log : x.obj)}</small></span><b>${p ? p.got + "/" + p.n : st.st === "done" ? "Done" : ""}</b></div>` }).join("") : `<p class="dim">None yet. People in Aurelia and the outposts have troubles of their own: talk to them.</p>`);
    const rd = LORE.filter(l => s.read[l.id]);
    h += `<h4>Lore (${rd.length} / ${LORE.length})</h4>` + (rd.length ? rd.map(l => `<details><summary>${l.n}</summary><p class="jtip">${fill(l.text)}</p></details>`).join("") : `<p class="dim">Glowing tablets stand near every guardian, in the outposts and in Aurelia.</p>`);
    m.innerHTML = h;
  }

  return { D, NPC, LORE, init() { S(); place() }, tick, near, interact, drawables, hud, questsTab, open, fill, step, goal, busy: () => !!Q, cam: () => Q && Q.camT, cine: () => !!(Q && Q.cine), flag: id => !!S().seen[id], set: id => { S().seen[id] = 1 }, say: (who, line) => open([{ who, say: line }]) };
})();
