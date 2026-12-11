/* Eternal Realms screens and loop: title, character creation, HUD, pause menu, shops, map, saving, music, touch controls.
   Loaded last; starts the main loop. */
/* Saves live on the server under the player's account (functions/api); ACCT.save is the copy in memory. */
const ACCT = { name: "", token: "", save: null, dirty: false, left: null };
try { const a = JSON.parse(localStorage.getItem("er-acct") || "{}"); ACCT.name = a.name || ""; ACCT.token = a.token || "" } catch (e) { }
let upT = null;
// Save format version. 3 = the gear economy (no levels); 4 = v2 (levels, skill trees, shards, story; 11 Dec 2026): every
// older save starts fresh (the account and its name stay). Bump it to wipe progress again.
const SAVE_V = 4;
async function api(path, opt = {}) {
  let r; try { r = await fetch("/api/" + path, { ...opt, headers: { "content-type": "application/json", ...(ACCT.token && { authorization: "Bearer " + ACCT.token }) } }) }
  catch (e) { throw new Error(location.protocol === "file:" ? "Accounts need the game server. Play from the website, not the file." : "Can't reach the server. Check your connection.") }
  const d = await r.json().catch(() => null);
  if (!d) throw Object.assign(new Error("This server has no accounts. Play from the website."), { status: r.status });
  if (!r.ok) throw Object.assign(new Error(d.error || "The server had a problem. Try again."), { status: r.status });
  return d;
}
async function pushSave(keepalive) { // send the latest save now; UI.save() calls this at most every 15 s
  clearTimeout(upT); upT = null; if (!ACCT.dirty || !ACCT.token) return;
  ACCT.dirty = false;
  try { await api("save", { method: "PUT", body: JSON.stringify({ save: ACCT.save }), keepalive }) }
  catch (e) { ACCT.dirty = true; if (e.status === 401) return loggedOut("Your session ended. Log in again to keep saving.", true); if (!keepalive) { UI.toast("Couldn't reach the server. Your progress will save when it's back."); upT = setTimeout(pushSave, 15000) } }
}
addEventListener("pagehide", () => pushSave(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) pushSave(true) });
let mode = "title", paused = false, last = performance.now(), saveT = 0, zoneCard = null, bannerQ = null;
const hpGhost = { v: 1 };
const UI = {
  toast(s, ms) { const e = $("#toast"); e.textContent = s; e.classList.add("on"); clearTimeout(UI._tt); UI._tt = setTimeout(() => e.classList.remove("on"), ms || 2400) },
  banner(t, col, sub) { bannerQ = { t, col: col || "#ffe27a", sub: sub || "", life: 2.6, k: 0 } },
  bossCard(b) { bannerQ = { t: b.n, col: b.col2, sub: b.sub, life: 2.4, k: 0, boss: 1 } },
  music(name) { if (!window.AUDIO) return; if (name) return AUDIO.music(name); const r = regAt(P.x, P.y); AUDIO.music(activeBoss && activeBoss.state === "fight" ? "boss" : REGION[r].music) },
  save() {
    if (mode !== "game" || P.dead) return;
    if (!ACCT.token) return;
    ACCT.save = JSON.parse(JSON.stringify({ v: SAVE_V, map: 2, me, x: Math.round(P.x), y: Math.round(P.y), at: Date.now() })); ACCT.dirty = true; UI.saved = 1.5;
    if (!upT) upT = setTimeout(pushSave, 15000);
  },
  load() { const d = ACCT.save; return d && d.v === SAVE_V ? d : null }, // older saves start a fresh hero (the account and its name stay)
  death() { const g = me.grave; $("#deathMsg").textContent = (g ? `Your ${[g.gold && g.gold + " gold", g.xp && g.xp + " XP"].filter(Boolean).join(" and ")} ${g.gold && g.xp ? "stay" : "stays"} where you fell. Touch your Remnant to take them back; fall again first and they are gone. ` : "") + "You wake at " + ((RPG.homes().find(h => h.id === me.home) || {}).n || "Aurelia") + "."; $("#death").hidden = false; snd("ui-open") },
  openMenu: t => openMenu(t)
};
window.UI = UI;

/* ---------- Screens ---------- */
function show(id) { $("#title").hidden = id !== "title" }
function unlockAudio() { if (window.AUDIO && !unlockAudio.done) { unlockAudio.done = 1; AUDIO.unlock(); if (mode !== "game") AUDIO.music("title") } }
addEventListener("pointerdown", unlockAudio); addEventListener("keydown", unlockAudio);
function refreshTitle() {
  $("#acct").hidden = !!ACCT.token || regView; $("#reg").hidden = !!ACCT.token || !regView; $("#tmenu").hidden = !ACCT.token; $("#bGo").disabled = false; $("#who").textContent = "Signed in as " + ACCT.name;
}
function loggedOut(msg, keep) { // keep: hold unsent progress so logging back in to the same account still saves it
  ACCT.left = keep && ACCT.dirty ? { name: ACCT.name, save: ACCT.save } : null;
  Object.assign(ACCT, { name: "", token: "", save: null, dirty: false }); clearTimeout(upT); upT = null; localStorage.removeItem("er-acct");
  if (mode === "game") toTitle(); else refreshTitle();
  $("#aMsg").textContent = msg || "";
}
let regView = false;
async function auth(kind) {
  const r = kind === "register", msg = $(r ? "#rMsg" : "#aMsg"), name = $(r ? "#rName" : "#aName").value.trim(), pass = $(r ? "#rPass" : "#aPass").value;
  if (r && pass !== $("#rPass2").value) { msg.textContent = "The passwords don't match."; return snd("error") }
  msg.textContent = r ? "Creating your account…" : "Logging in…";
  try {
    const d = await api(kind, { method: "POST", body: JSON.stringify({ name, pass }) });
    Object.assign(ACCT, { name: d.name, token: d.token, save: d.save, dirty: false }); localStorage.setItem("er-acct", JSON.stringify({ name: d.name, token: d.token }));
    if (ACCT.left && ACCT.left.name === d.name) { ACCT.save = ACCT.left.save; ACCT.dirty = true; pushSave() } ACCT.left = null;
    ["#aPass", "#rPass", "#rPass2"].forEach(k => $(k).value = ""); msg.textContent = ""; regView = false; refreshTitle(); snd("save");
  } catch (e) { msg.textContent = e.message; snd("error") }
}
$("#acct").onsubmit = e => { e.preventDefault(); auth("login") };
$("#reg").onsubmit = e => { e.preventDefault(); auth("register") };
const regSwap = on => { regView = on; $("#rMsg").textContent = $("#aMsg").textContent = ""; if (on) $("#rName").value ||= $("#aName").value; refreshTitle(); $(on ? "#rName" : "#aName").focus() };
$("#bReg").onclick = () => regSwap(true);
$("#bBack").onclick = () => regSwap(false);
$("#bOut").onclick = async () => { await pushSave(); api("logout", { method: "POST" }).catch(() => { }); loggedOut() };
if (ACCT.token) { $("#who").textContent = "Loading your hero…"; $("#tmenu").hidden = false; $("#bGo").disabled = true; /* until the cloud save arrives, so a fresh hero can't replace it */ api("save").then(d => { ACCT.name = d.name; ACCT.save = d.save; refreshTitle() }, e => e.status === 401 ? loggedOut("Your session ended. Log in again.") : ($("#who").textContent = e.message)) }
else refreshTitle();
document.querySelectorAll("[data-sfx]").forEach(b => b.addEventListener("click", () => snd("ui-click")));
const realmLoaded = () => LOAD.n >= LOAD.total || performance.now() > 20000;
$("#bGo").onclick = () => { if (!realmLoaded()) return; const s = UI.load(); if (!s) Object.assign(me, fresh(), { name: ACCT.name }); startGame(s) }; // one save per account: carry on, or start a fresh hero named after the account
$("#bHow").onclick = () => openMenu("Controls", true);
$("#bSet").onclick = () => openMenu("Settings", true);
// A new hero: the Wanderer's sword and armour, 50 gold and a few potions. inv/eq/seen/pity: see js/craft.js.
const fresh = () => ({ name: "Hero", ci: 0, hints: 0, gold: 50, hp: 1, mp: 1, ult: 0, items: { hp: 3, mp: 2, elixir: 0 }, bosses: {}, bossT: {}, chests: [], kills: 0, playT: 0, title: "Wanderer", quest: null,
  inv: { mats: {}, items: { "wanderer-sword": 0, "wanderer-helm": 0, "wanderer-chest": 0, "wanderer-legs": 0 } }, eq: { weapon: "wanderer-sword", helm: "wanderer-helm", chest: "wanderer-chest", legs: "wanderer-legs" }, seen: {}, pity: {}, ways: { plaza: 1 } });
function startGame(save) {
  if (save) { Object.assign(me, fresh(), save.me); me.items = Object.assign(fresh().items, save.me.items); me.ci = 0; /* for now everyone plays the Swordsman */
    P.x = save.x; P.y = save.y; if (save.map !== 2 || boxHits(P.x, P.y, P.hw, P.hh)) { P.x = SPAWN.x; P.y = SPAWN.y } } /* saves from the old map start at the plaza */
  else { P.x = SPAWN.x; P.y = SPAWN.y }
  delete me.up; /* old shop upgrade levels, gone with the gear economy */ econ.init(); RPG.init(); STORY.init(); if (typeof gear !== "undefined") gear.rev++; // redraw the hero in the saved gear
  const st = stats(); if (!save) { me.hp = st.mhp; me.mp = st.mmp } me.hp = Math.min(me.hp || st.mhp, st.mhp); me.mp = Math.min(me.mp || st.mmp, st.mmp);
  Object.assign(P, { dead: false, z: 0, vz: 0, hop: false, iframes: 1, vx: 0, vy: 0, zone: "" });
  resetFoes(); CAM.x = P.x; CAM.y = P.y; mode = "game"; show("");
  $("#hudDom").hidden = false; if (matchMedia("(pointer:coarse)").matches) { $("#touch").hidden = false; TOUCH.on = true }
  NET.start(); // the shared world, when signed in (js/net.js)
  UI.music(); if (!save) UI.save();
  UI.hints = me.hints ? null : (TOUCH.on ? HINTS_TOUCH : HINTS).slice(); UI.hintT = 4; me.hints = 1; // first-time tips, once per hero
}
// First-time tips for a new hero: toasts one after another while playing (paused menus hold them), never blocking.
const HINTS = ["WASD to move, the mouse to aim, Left Click to attack. Follow the green arrow: it always points to what's next.",
  "F talks to people, reads the glowing tablets and opens chests. Aurelia's people have work for you.",
  "Shift dashes: two in a row, then a short breath while they refill. Dash through a hit to dodge it.",
  "Hold Left Click to charge a heavy blow. Right Click parries just as a hit lands.",
  "Foes and guardians give XP. Each level: 5 stat points and a skill point. Esc opens the menu to spend them.",
  "Z X C V cast your spells. Each guardian you fell leaves a Shard: a new spell, attuned in the Skills tab.",
  "If you fall, your gold and XP stay where you died. Go back and touch your Remnant, or lose it on your next death."];
const HINTS_TOUCH = ["Drag the stick to move and aim. Tap Attack. Follow the green arrow: it always points to what's next.",
  "Use talks to people, reads the glowing tablets and opens chests. Aurelia's people have work for you.",
  "Dash dodges: two in a row, then a short breath while they refill. Dash through a hit to dodge it.",
  "Hold Attack to charge a heavy blow. Tap Parry just as a hit lands.",
  "Foes and guardians give XP. Each level: 3 stat points and a skill point. The ≡ button opens the menu to spend them.",
  "The spell buttons cast your spells. Each guardian you fell leaves a Shard: a new spell, attuned in the Skills tab.",
  "If you fall, your gold and XP stay where you died. Go back and touch your Remnant, or lose it on your next death."];
function hintTick(dt) { if (!UI.hints || !UI.hints.length || (UI.hintT -= dt) > 0) return; UI.toast(UI.hints.shift(), 6000); UI.hintT = 7 }
$("#bRise").onclick = () => { $("#death").hidden = true; const g = me.gold; respawn(); me.gold = g; /* death costs nothing now */ UI.music(); UI.save(); snd("ui-close") };

/* ---------- Pause menu, settings, controls ---------- */
const TABS = ["Hero", "Skills", "Spells", "Gear", "Bag", "Quests", "Journal", "Bestiary", "Feats", "Controls", "Settings"];
function openMenu(t, fromTitle) { paused = true; $("#menu").hidden = false; $("#menu").dataset.title = fromTitle ? 1 : ""; $("#mSave").hidden = $("#mQuit").hidden = !!fromTitle; $("#bClose").textContent = fromTitle ? "Back" : TOUCH.on ? "Resume" : "Resume (Esc)"; tab(t || "Hero"); snd("ui-open") }
function closeMenu() { paused = false; $("#menu").hidden = true; snd("ui-close") }
const KEYCAP = s => `<kbd>${s}</kbd>`;
const CONTROLS = [["Move", "W A S D"], ["Aim", "Mouse"], ["Attack (time presses for a 3-hit combo; slash parries attacks it meets)", "Left Click / J"], ["Charged blow (hold, release; the charge survives a dash)", "Hold Left Click / J"], ["Parry (with a charge held: charged counter)", "Right Click / K"], ["Dash (up to 3 in a row; press again in rhythm for a perfect chain with longer dodge)", "Shift"], ["Phantom strike: dash right after a swing to cut every foe on your path", "Swing, then Shift"], ["Jump (down ledges; boss attacks still hit)", "Space"], ["Plunge slam (attack while in the air)", "Left Click / J"], ["Boss shockwave rings: dash through them (a jump won't clear them; the dash makes you untouchable)", "Shift / L"], ["Skill", "E"], ["Fireball (hold to charge)", "R"], ["Ultimate", "Q"], ["Spells (set them in the Spells tab)", "Z / X / C / V"], ["Interact", "F"], ["Potions", "1 2 3"], ["World map", "M"], ["Menu (Gear tab: equip what Borin forges)", "Esc / Tab"]];
// The four weapon types, each with its own moveset (shown under the controls).
const WEAPON_TIPS = [["Sword", "fast 3-hit combo"], ["Greatsword / hammer", "slow, huge arcs, staggers bosses"], ["Spear / scythe", "long reach, sweeping arcs"], ["Dual daggers", "very fast, short reach"]];
function tab(t) {
  $("#tabs").innerHTML = TABS.filter(x => !$("#menu").dataset.title || x === "Controls" || x === "Settings").map(x => `<button class="btn ${x === t ? "" : "ghost"}" data-t="${x}">${x}</button>`).join("");
  $("#tabs").querySelectorAll("button").forEach(b => b.onclick = () => { snd("ui-click"); tab(b.dataset.t) });
  const m = $("#mbody"), c = CLS[me.ci], st = stats();
  if (t === "Hero") {
    const g = gstats(), w = GEAR.weapons[g.weapon] || {};
    m.innerHTML = heroHtml() + [["Bosses defeated", BOSSES.filter(b => !b.sidekick && me.bosses[b.id]).length + " / " + BOSSES.filter(b => !b.sidekick).length], ["Weapon", `${w.n || "?"}${lvTag(gear.level(g.weapon))} <span class="dim">· ${TYPE_N[g.type] || g.type}</span>`], ["Damage", g.dmg], ["Attack speed", "×" + g.spd], ["Reach", "×" + g.reach], ["Defence", g.def], ["Set bonuses", g.bonuses.length ? g.bonuses.map(b => `${GEAR.sets[b.set].n} ${b.pieces}-piece: <span class="dim">${b.d}</span>`).join("<br>") : "<span class=dim>none</span>"], ["Gold", "🪙 " + me.gold], ["Foes defeated", me.kills], ["Deaths", me.cnt.deaths], ["Play time", mmss(me.playT * 1000)], ["Guardians", BOSSES.filter(b => !b.sidekick).map(b => (me.bosses[b.id] ? "✅ " : "⬜ ") + (bossMet(b) ? b.tn || b.n : "???") + (ACCT.name.toLowerCase() === "seiya" && !$("#menu").dataset.title ? ` <button class="btn small" data-tp="${b.id}">Teleport</button>` : "")).join("<br>")]].map(r => `<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join("");
  }
  m.querySelectorAll("[data-tp]").forEach(x => x.onclick = () => { closeMenu(); bossTeleport(x.dataset.tp) }); // the "seiya" account only: jump to any guardian
  if (t === "Hero") heroWire(m);
  if (t === "Skills") skillsTab(m);
  if (t === "Spells") spellsTab(m);
  if (t === "Quests") STORY.questsTab(m);
  if (t === "Bestiary") bestiaryTab(m);
  if (t === "Feats") featsTab(m);
  if (t === "Gear") gearTab(m);
  if (t === "Bag") bagTab(m);
  if (t === "Journal") journalTab(m);
  if (t === "Controls") m.innerHTML = `<div class="keys">${CONTROLS.map(r => `<div class="krow"><span>${r[0]}</span><span>${r[1].split(" / ").map(KEYCAP).join(" ")}</span></div>`).join("")}</div><h4>Weapons</h4><div class="keys">${WEAPON_TIPS.map(r => `<div class="krow"><span>${r[0]}</span><span class="dim">${r[1]}</span></div>`).join("")}</div><p class="dim">Touch screens get an on-screen stick and buttons. Hold the Attack button to charge.</p>`;
  if (t === "Settings") {
    const v = window.AUDIO ? AUDIO.volumes : { master: 1, music: .6, sfx: .8 };
    m.innerHTML = ["master", "music", "sfx"].map(k => `<label class="row"><span>${{ master: "Master volume", music: "Music", sfx: "Sound effects" }[k]}</span><input type="range" min="0" max="1" step="0.05" value="${v[k]}" data-v="${k}"></label>`).join("") + `<label class="row"><span>Screen shake</span><input type="checkbox" id="optShake" ${OPT.shake ? "checked" : ""}></label><label class="row"><span>Damage numbers</span><input type="checkbox" id="optNum" ${OPT.nums ? "checked" : ""}></label><label class="row"><span>Reduced effects</span><input type="checkbox" id="optLowFx" ${OPT.lowFx ? "checked" : ""}></label><label class="row"><span>Quest tracker and guide arrow</span><input type="checkbox" id="optGuide" ${OPT.guide !== false ? "checked" : ""}></label>`;
    m.querySelectorAll("[data-v]").forEach(i => i.oninput = () => { if (window.AUDIO) AUDIO.setVolume({ [i.dataset.v]: +i.value }) });
    $("#optShake").onchange = e => { OPT.shake = e.target.checked; saveOpt() }; $("#optNum").onchange = e => { OPT.nums = e.target.checked; saveOpt() }; $("#optLowFx").onchange = e => { OPT.lowFx = e.target.checked; saveOpt() }; $("#optGuide").onchange = e => { OPT.guide = e.target.checked; saveOpt() };
  }
}
const OPT = Object.assign({ shake: true, nums: true }, JSON.parse(localStorage.getItem("er-opt") || "{}"));
const saveOpt = () => localStorage.setItem("er-opt", JSON.stringify(OPT));
$("#bClose").onclick = closeMenu;
$("#mSave").onclick = async () => { UI.save(); await pushSave(); if (!ACCT.dirty) { snd("save"); UI.toast("Game saved") } };
function toTitle() { NET.stop(); closeMenu(); mode = "title"; $("#hudDom").hidden = true; $("#touch").hidden = true; show("title"); refreshTitle(); if (window.AUDIO) AUDIO.music("title") }
$("#mQuit").onclick = () => { UI.save(); pushSave(); toTitle() };

/* ---------- v2 RPG tabs: level and stats, skill trees and shards, spell loadout, bestiary, feats (rules: js/rpg.js) ---------- */
const pct = v => Math.round(v * 100) + "%";
function heroHtml() {
  RPG.init(); const st = stats(), nd = RPG.need(me.lv), full = me.lv >= RPG.CAP;
  return `<div class="shead"><h3>${me.name} <span class="dim">the ${me.title}</span></h3><b style="color:#c8a0ff">Level ${me.lv}</b></div>`
    + `<div class="xpbar"><i style="width:${full ? 100 : Math.min(100, me.xp / nd * 100)}%"></i><span>${full ? "Level cap" : `${me.xp} / ${nd} XP`}</span></div>`
    + (me.grave ? `<p class="dim" style="color:#c8a0ff">Your Remnant waits where you fell: ${me.grave.gold} gold, ${me.grave.xp} XP.</p>` : "")
    + `<h4>Attributes ${me.pts ? `<small class="ok">· ${me.pts} point${me.pts > 1 ? "s" : ""} to spend</small>` : ""}</h4>`
    + Object.entries(RPG.STAT).map(([k, v]) => `<div class="row"><span><b>${v.n}</b> ${me.sp[k]}<br><small class="dim">${v.d}</small></span><button class="btn small" data-st="${k}" ${me.pts ? "" : "disabled"}>+</button></div>`).join("")
    + `<h4>Totals</h4><div class="row"><span>HP</span><b>${Math.ceil(me.hp)} / ${st.mhp}</b></div><div class="row"><span>MP</span><b>${Math.floor(me.mp)} / ${st.mmp}</b></div>`
    + `<div class="row"><span>Attack</span><b>${Math.round(st.atk)}</b></div><div class="row"><span>Critical chance</span><b>${pct(st.crit)}</b></div><div class="row"><span>Spell power</span><b>×${(st.spellK || 1).toFixed(2)}</b></div>`
    + `<div class="row"><span>Skill points</span><b>${me.skp}</b></div><div class="row"><span>Reset attributes <small class="dim">(the first time is free)</small></span><button class="btn small ghost" id="bRespec" ${me.gold >= RPG.respecCost() ? "" : "disabled"}>${RPG.respecCost() ? "🪙 " + RPG.respecCost() : "Free"}</button></div>`;
}
function heroWire(m) {
  m.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { if (RPG.addStat(b.dataset.st)) tab("Hero") });
  const r = $("#bRespec"); if (r) r.onclick = () => { if (RPG.respec("stats")) { UI.toast("Your attribute points are yours to spend again."); tab("Hero") } };
}
function skillsTab(m) {
  RPG.init();
  const tree = t => { const T0 = RPG.TREES[t]; return `<div class="tree"><h4 style="color:${T0.col}">${FX.skHtml("tree-" + t)}${T0.n} <small class="dim">${RPG.inTree(t)} pts</small></h4><small class="dim">${T0.d}</small>`
    + RPG.NODES.filter(n => n.t === t).map(n => { const r = RPG.rank(n.id), open = RPG.nodeOpen(n), maxed = r >= n.max;
      return `<button class="node${r ? " own" : ""}${open ? "" : " lock"}" data-n="${n.id}" ${open && !maxed && me.skp ? "" : "disabled"} title="${open ? "" : "Needs " + n.row * 2 + " points in " + T0.n}">${FX.skHtml(n.id)}<b>${n.n}</b> <i>${r}/${n.max}</i><br><small>${n.d}${n.max > 1 ? " per rank" : ""}</small>${open ? "" : `<br><small class="dim">🔒 ${n.row * 2} pts in ${T0.n}</small>`}</button>` }).join("") + `</div>` };
  const ids = Object.keys(me.shards);
  m.innerHTML = `<div class="shead"><p>Skill points: <b>${me.skp}</b> <small class="dim">· one per level · a node opens once its tree holds enough points</small></p><button class="btn small ghost" id="bSkReset">Reset (free)</button></div><div class="trees">${["w", "g", "b"].map(tree).join("")}</div>`
    + `<h4>Shards <small class="dim">· one from each guardian's first fall</small></h4><p class="dim bonus">Attune a Shard to a tree: Wrath makes its spell hit 25% harder, Gale cuts its cooldown by 30%, Bulwark shields you when you cast it. Each Shard also strengthens its tree a little (+2% damage, speed or protection).</p>`
    + (ids.length ? ids.map(id => { const sp = RPG.SPELLS[id]; return `<div class="row"><span>${FX.skHtml(id)}<b style="color:#5ae0ff">Shard of ${RPG.bossName(id)}</b><br><small class="dim">${sp ? "Spell: " + sp.n + " — " + sp.d : ""}</small></span><span class="att">${["w", "g", "b"].map(t => `<button class="btn small ${me.shards[id] === t ? "" : "ghost"}" data-at="${id}" data-t="${t}">${RPG.TREES[t].n}</button>`).join("")}</span></div>` }).join("") : `<p class="dim">No Shards yet. Fell a guardian.</p>`);
  m.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { if (RPG.learn(b.dataset.n)) tab("Skills") });
  m.querySelectorAll("[data-at]").forEach(b => b.onclick = () => { RPG.attune(b.dataset.at, b.dataset.t); tab("Skills") });
  $("#bSkReset").onclick = () => { if (RPG.respec("skills")) tab("Skills") };
}
let spellPick = 0;
function spellsTab(m) {
  RPG.init(); const n = RPG.slotsAt(me.lv);
  m.innerHTML = `<p class="dim">Pick a slot, then a spell for it. ${TOUCH.on ? "The spell buttons" : "Z X C V"} cast them. More slots open at level 8 and 15.</p><div class="slots">`
    + me.load.map((id, i) => { const s = RPG.SPELLS[id]; return `<button class="slot sslot${i === spellPick ? " sel" : ""}" data-sl="${i}" ${i < n ? "" : "disabled"}><kbd>${RPG.SLOTN[i]}</kbd>${s && i < n ? FX.skHtml(id) : ""}<b>${i < n ? s ? s.n : "Empty" : "🔒 Lv " + (i === 2 ? 8 : 15)}</b>${s ? `<small class="dim">${s.mp} MP · ${s.cd} s</small>` : ""}</button>` }).join("") + `</div><h4>Known spells</h4>`
    + me.spells.map(id => { const s = RPG.SPELLS[id]; if (!s) return ""; const at = me.shards[id]; return `<div class="row"><span>${FX.skHtml(id)}<b>${s.n}</b> <small class="dim">${s.mp} MP · ${s.cd} s${at ? " · attuned: " + RPG.TREES[at].n : ""}</small><br><small>${s.d}</small></span><button class="btn small" data-sp="${id}">${me.load.indexOf(id) === spellPick ? "In " + RPG.SLOTN[spellPick] : "Set to " + RPG.SLOTN[spellPick]}</button></div>` }).join("")
    + (me.spells.length < 2 ? `<p class="dim">Each guardian's Shard teaches a new spell.</p>` : "") + `<p class="row"><span></span><button class="btn small ghost" data-sp="">Clear slot ${RPG.SLOTN[spellPick]}</button></p>`;
  m.querySelectorAll("[data-sl]").forEach(b => b.onclick = () => { spellPick = +b.dataset.sl; snd("ui-click"); tab("Spells") });
  m.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => { RPG.setSlot(spellPick, b.dataset.sp || null); tab("Spells") });
}
function bestiaryTab(m) {
  const F = STORY.D.bestiary || {}, types = Object.keys(typeof EDEF !== "undefined" ? EDEF : {});
  const seen = types.filter(k => me.best[k]);
  m.innerHTML = `<p class="dim">${seen.length} of ${types.length} kinds of foe defeated.</p>` + types.map(k => { const d = EDEF[k], n = me.best[k] || 0;
    return `<div class="row"><span><b>${n ? d.n : "???"}</b>${n ? `<br><small class="dim">${F[k] || ""}</small>` : ""}</span><small>${n ? `HP ${d.hp} · ${n} defeated` : "Not met"}</small></div>` }).join("");
}
function featsTab(m) {
  const got = RPG.FEATS.filter(f => me.feats[f.id]).length;
  m.innerHTML = `<p class="dim">${got} of ${RPG.FEATS.length} feats.</p>` + RPG.FEATS.map(f => `<div class="row${me.feats[f.id] ? "" : " dim"}"><span>${me.feats[f.id] ? "🏆" : "▫️"} <b>${f.n}</b><br><small>${f.d}</small></span></div>`).join("");
}

/* ---------- Gear, bag, shops and the smithy (economy data and rules: js/craft.js) ---------- */
const TYPE_N = { sword: "Sword", great: "Greatsword / hammer", spear: "Spear / scythe", dagger: "Dual daggers" };
const SLOT_N = { weapon: "Weapon", helm: "Helm", chest: "Chest", legs: "Legs" };
const lvTag = l => l > 0 ? " +" + l : "";
const gstats = o => gear.stats(o);
const ICO = (id, sz = 32) => `<canvas width="${sz}" height="${sz}" data-ic="${id}"></canvas>`;
const matN = id => econ.seen(id) ? CRAFT.mats[id].n : "?";
function paintIcons(el) {
  el.querySelectorAll("canvas[data-ic]").forEach(c => {
    const id = c.dataset.ic;
    if (ITEMS[id]) return iconTo(c, id);
    if (id !== "?") return CRAFT.icon(c, id);
    const g = c.getContext("2d"); g.fillStyle = "#3a2c5a"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#ffe9c4"; g.font = `bold ${c.width * .7}px "Pixelify Sans",monospace`; g.textAlign = "center"; g.fillText("?", c.width / 2, c.height * .75);
  });
}
const SET_BOSS = Object.fromEntries(Object.values(CRAFT.BOSS).map(b => [b.set, b.n]));
const leaveBtn = `<p style="text-align:right;margin:10px 0 0"><button class="btn ghost" id="sx">Leave (Esc)</button></p>`;
const shopHead = npc => `<h3>${npc.n}</h3><p class="dim">${pick(npc.lines)}</p><p>🪙 <b>${me.gold}</b> gold</p>`;

// Pause menu: the four slots, owned gear to equip, and what you are wearing adds up to.
// The weapon's signature skill (E) and its type's ultimate (Q), from GEAR.weapons[id].skill / .ult (js/gear.js).
const skillHtml = w => `<p class="skl"><b>Skill (E): ${w.skill.n}</b> — ${w.skill.d} · ${w.skill.mp} MP · ${w.skill.cd} s<br><b>Ultimate (Q): ${w.ult.n}</b> — ${w.ult.d}</p>`;
// Cloak dyes (COMBAT's gear.dyes / gear.setDye, saved in me.eq.dye): free swatches beside a live hero preview.
const hasDyes = () => typeof gear.setDye === "function" && Array.isArray(gear.dyes) && gear.dyes.length;
const dyeRow = () => hasDyes() ? `<div class="dyes"><canvas id="gPrev" width="96" height="112"></canvas><div><h4>Cloak dye <small class="dim">· free</small></h4><div class="sw">`
  + gear.dyes.map(d => `<button class="${(me.eq.dye || gear.dyes[0].id) === d.id ? "on" : ""}" data-dye="${d.id}" title="${d.n}" aria-label="${d.n}" style="background:${d.col}"></button>`).join("")
  + `</div><small class="dim" id="dyeN">${(gear.dyes.find(d => d.id === me.eq.dye) || gear.dyes[0]).n}</small></div></div>` : "";
function dyeWire(m) {
  if (!hasDyes()) return;
  m.querySelectorAll("[data-dye]").forEach(b => b.onclick = () => { gear.setDye(b.dataset.dye); m.querySelectorAll("[data-dye]").forEach(x => x.classList.toggle("on", x === b)); $("#dyeN").textContent = b.title; snd("equip"); UI.save() });
  const c = $("#gPrev"), g = c.getContext("2d"), dirs = [["idle-down", 0], ["idle-right", 0], ["idle-up", 0], ["idle-right", 1]];
  const loop = () => { if (!c.isConnected) return; requestAnimationFrame(loop); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    const [a, flip] = dirs[Math.floor(T / 1.6) % 4], w = me.eq.weapon; drawHero(g, 48, 102, 2, { a, i: heroLoop(a), wpn: 1, flip }, w, (GEAR.weapons[w] || {}).accent, { eq: gear.eq() }) };
  loop();
}
function gearTab(m) {
  econ.init(); const g = gstats(), slots = ["weapon", ...GEAR.SLOTS], ready = econ.list().filter(c => c.ok).length;
  m.innerHTML = `<div class="slots">` + slots.map(s => { const id = me.eq[s]; return `<div class="slot">${ICO(id, 40)}<small class="dim">${SLOT_N[s]}</small><b>${econ.nameOf(id)}${GEAR.weapons[id] ? lvTag(econ.lvl(id)) : ""}</b></div>` }).join("") + `</div>` + dyeRow()
    + `<p class="dim">Damage <b>${g.dmg}</b> · speed <b>×${g.spd}</b> · reach <b>×${g.reach}</b> · defence <b>${g.def}</b> · HP <b>+${g.hp}</b>${g.bonuses.map(b => `<br>${GEAR.sets[b.set].n} ${b.pieces}-piece: ${b.d}`).join("")}</p>`
    + skillHtml(GEAR.weapons[me.eq.weapon])
    + (ready ? `<p class="ok">Borin the Blacksmith can make ${ready} thing${ready > 1 ? "s" : ""} for you right now.</p>` : "")
    + slots.map(s => { const own = Object.keys(me.inv.items).filter(id => econ.slotOf(id) === s); return `<h4>${SLOT_N[s]}</h4>` + own.map(id => { const w = GEAR.weapons[id], a = GEAR.armor[id], l = econ.lvl(id);
      return `<div class="good">${ICO(id)}<span><b>${econ.nameOf(id)}${w ? lvTag(l) : ""}</b><br><small class="dim">${w ? `${TYPE_N[w.type]} · damage ${w.lv[l].dmg}` : `defence ${a.def} · HP +${a.hp}`}</small></span>${me.eq[s] === id ? `<small class="ok">Equipped</small>` : `<button class="btn small" data-eq="${id}">Equip</button>`}</div>` }).join("") }).join("");
  m.querySelectorAll("[data-eq]").forEach(b => b.onclick = () => { econ.equip(b.dataset.eq); tab("Gear") });
  paintIcons(m);  dyeWire(m);
}
// Pause menu: potions, then every material found so far, by where it comes from.
function bagTab(m) {
  econ.init();
  const pots = Object.keys(ITEMS).map(k => `<div class="good">${ICO(k)}<span><b>${ITEMS[k].n}</b> ×${me.items[k]}<br><small class="dim">${ITEMS[k].d}</small></span><button class="btn small" data-u="${k}" ${me.items[k] ? "" : "disabled"}>Use</button></div>`).join("");
  const ids = Object.keys(CRAFT.mats).filter(id => econ.seen(id)), groups = {};
  for (const id of ids) (groups[CRAFT.mats[id].from] ||= []).push(id);
  const mats = Object.entries(groups).map(([src, l]) => `<h4>${src}</h4>` + l.map(id => { const x = CRAFT.mats[id];
    return `<div class="good${econ.count(id) ? "" : " dim"}" data-mat="${id}">${ICO(id)}<span><b style="color:${CRAFT.RAR[x.r].col}">${x.n}</b> ×${econ.count(id)}<br><small class="dim">${CRAFT.RAR[x.r].n} · ${CRAFT.source(id)}</small></span></div>` }).join("")).join("");
  const hid = Object.keys(CRAFT.mats).length - ids.length;
  m.innerHTML = `<h4>Potions</h4>${pots}<h4>Materials</h4>${mats || `<p class="dim">No materials yet. Guardians drop parts; foes out in the lands drop ore.</p>`}${hid ? `<p class="dim">${hid} more materials still to find.</p>` : ""}`;
  m.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { useItem(b.dataset.u); tab("Bag") });
  paintIcons(m);
}

function openShop(npc) {
  paused = true; $("#shop").hidden = false; snd("ui-open"); econ.init(); $("#loot").hidden = true;
  const box = $("#shop .box"), kind = npc.id === "blacksmith" ? "smith" : npc.id === "mystic" ? "trade" : npc.shop;
  box.classList.toggle("wide", kind === "smith"); if (kind === "smith") smithOpen();
  const draw = () => {
    if (kind === "inn") { box.innerHTML = `<h3>${npc.n}</h3><p>${pick(npc.lines)}</p><p class="dim">Resting restores all HP and MP and records your journey.</p><div class="row"><button class="btn" id="rest">Rest and save</button><button class="btn ghost" id="sx">Leave</button></div>`; $("#rest").onclick = () => { const st = stats(); me.hp = st.mhp; me.mp = st.mmp; UI.save(); snd("save"); flash(.5, "#fff2c0"); closeShop(); UI.banner("Rested", "#ffe27a", "Journey saved") }; $("#sx").onclick = closeShop; return }
    if (kind === "smith") smithy(npc, box, draw);
    else if (kind === "trade") exchange(npc, box, draw);
    else potionShop(npc, box, draw);
    paintIcons(box); const x = $("#sx"); if (x) x.onclick = closeShop;
  };
  draw();
}
// Mira: potions for gold, one card each.
function potionShop(npc, box, draw) {
  box.innerHTML = shopHead(npc) + `<div class="cards">` + CRAFT.POTIONS.map((p, i) => `<div class="card">${ICO(p.k, 40)}<b>${ITEMS[p.k].n}</b><small class="dim">${ITEMS[p.k].d}</small><small>You have ${me.items[p.k]} · ${TOUCH.on ? ["HP", "MP", "EL"][i] + " button" : "key " + (i + 1)}</small><button class="btn small" data-b="${i}" ${me.gold < p.p ? "disabled" : ""}>🪙 ${p.p}</button></div>`).join("") + `</div>` + leaveBtn;
  box.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { const p = CRAFT.POTIONS[+b.dataset.b]; if (me.gold < p.p) return snd("error"); me.gold -= p.p; me.items[p.k]++; snd("buy"); UI.save(); draw() });
}
// Seren: trade spare parts of one guardian for the ones you lack (only guardians you have parts from).
function exchange(npc, box, draw) {
  const rows = CRAFT.TRADE.map((t, i) => ({ t, i })).filter(({ t }) => CRAFT.BOSS[t.boss].m.some(econ.seen));
  const side = o => Object.entries(o).map(([id, n]) => `${ICO(econ.seen(id) ? id : "?", 24)}<span data-mat="${id}" class="${econ.count(id) >= n ? "" : "no"}">${n}× ${matN(id)}</span>`).join(" ");
  let last = null;
  box.innerHTML = shopHead(npc) + (rows.length ? rows.map(({ t, i }) => { const can = me.gold >= t.gold && Object.entries(t.give).every(([k, n]) => econ.count(k) >= n);
    const h = t.boss !== last ? `<h4>${CRAFT.BOSS[t.boss].n} parts</h4>` : ""; last = t.boss;
    return h + `<div class="trade"><span class="tside">${side(t.give)}</span><b>→</b><span class="tside">${side({ [t.get[0]]: t.get[1] })}</span><button class="btn small" data-t="${i}" ${can ? "" : "disabled"}>🪙 ${t.gold}</button></div>` }).join("")
    : `<p class="dim">No trades yet: they open once you find a guardian's parts.</p>`) + leaveBtn;
  box.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { const t = CRAFT.TRADE[+b.dataset.t]; if (econ.trade(+b.dataset.t)) UI.toast(`Seren hands you ${t.get[1]} ${CRAFT.mats[t.get[0]].n}`); draw() });
}

// Borin: a Monster Hunter smithy. Tabs: everything you can make now (Terraria-style), weapon trees by type, armour by set.
const SM = { tab: "can", sel: null };
// Items each tab lists, in order ("can": ready now, then almost there).
const canList = all => all.filter(c => c.ok).concat(all.filter(c => !c.ok && c.close > .2).slice(0, 10));
const smithIds = (tab, all) => tab === "can" ? canList(all).map(c => c.id) : tab === "weapons" ? Object.keys(TYPE_N).flatMap(t => Object.values(GEAR.weapons).filter(w => w.type === t).sort((a, b) => a.tier - b.tier).map(w => w.id))
  : Object.values(GEAR.sets).sort((a, b) => a.tier - b.tier).flatMap(s => GEAR.SLOTS.map(sl => s.id + "-" + sl));
// Every visit: "Can craft now" when it lists something, else the tab of the cheapest next step.
function smithOpen() {
  const all = econ.list(), can = canList(all);
  if (can.length) { SM.tab = "can"; SM.sel = can[0].id; return }
  const c = all.slice().sort((a, b) => a.gold - b.gold)[0]; SM.tab = c && econ.kindOf(c.id) === "weapon" ? "weapons" : c ? "armour" : "can"; SM.sel = c ? c.id : null;
}
function smithy(npc, box, draw) {
  const all = econ.list(), ready = all.filter(c => c.ok), ids = smithIds(SM.tab, all);
  if (!ids.includes(SM.sel)) SM.sel = ids[0] || null;
  const tabs = [["can", `Can craft now (${ready.length})`], ["weapons", "Weapons"], ["armour", "Armour"]];
  box.innerHTML = `<div class="shead"><h3>${npc.n}</h3><span>🪙 <b>${me.gold}</b> gold</span></div>`
    + `<div class="tabs">${tabs.map(([k, n]) => `<button class="btn ${SM.tab === k ? "" : "ghost"}" data-st="${k}">${n}</button>`).join("")}</div>`
    + `<div class="smith"><div class="slist">${smithList(all)}</div><div class="sdet">${smithDetail(SM.sel)}</div></div>` + leaveBtn;
  box.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { SM.tab = b.dataset.st; SM.sel = null; snd("ui-click"); draw() });
  // On a phone the detail sits under the list: bring it into view when an item is picked.
  box.querySelectorAll("[data-sel]").forEach(b => b.onclick = () => { SM.sel = b.dataset.sel; snd("ui-click"); draw(); if (innerWidth <= 720) $(".sdet").scrollIntoView({ block: "start", behavior: "smooth" }) });
  const c = $("#sCraft"); if (c) c.onclick = () => { const id = SM.sel, l = econ.next(id); if (!econ.craft(id)) return; flash(.25, "#ffe27a"); UI.toast(l ? `${econ.nameOf(id)} is now +${l}` : `Borin forged the ${econ.nameOf(id)}`); draw() };
  const e = $("#sEquip"); if (e) e.onclick = () => { econ.equip(SM.sel); UI.toast(`Equipped the ${econ.nameOf(SM.sel)}`); draw() };
}
const stepN = l => l === 0 ? "Forge" : "Upgrade to +" + l;
function needText(c) { // what is still missing, shortest first
  const m = c.rows.filter(r => r.have < r.n).map(r => `${r.n - r.have} ${r.seen ? CRAFT.mats[r.id].n : "?"}`);
  if (me.gold < c.gold) m.push(`${c.gold - me.gold} gold`); if (!c.parentOk) m.unshift(econ.nameOf(c.parent) + " +2"); return m.join(", ");
}
function srow(id, sub, badge) { return `<button class="srow${SM.sel === id ? " sel" : ""}" data-sel="${id}">${ICO(id)}<span><b>${econ.nameOf(id)}</b><br><small class="dim">${sub}</small></span>${badge || ""}</button>` }
function smithList(all) {
  if (SM.tab === "can") {
    const ready = all.filter(c => c.ok), near = all.filter(c => !c.ok && c.close > .2).slice(0, 10);
    return `<h4>Ready now</h4>` + (ready.length ? ready.map(c => srow(c.id, `${stepN(c.l)} · 🪙 ${c.gold}`, `<i class="dot"></i>`)).join("") : `<p class="dim">Nothing yet. Beat guardians for parts and foes for ore and gold.</p>`)
      + (near.length ? `<h4>Almost there</h4>` + near.map(c => srow(c.id, `${stepN(c.l)} · needs ${needText(c)}`, `<i class="pct">${Math.round(c.close * 100)}%</i>`)).join("") : "");
  }
  const nodes = id => { const have = econ.lvl(id), nx = econ.next(id), ok = nx != null && econ.check(id, nx).ok, n = CRAFT.R[id] ? CRAFT.R[id].length : 1;
    return `<span class="nodes">${["F", "+1", "+2"].slice(0, n).map((s, i) => `<i class="${i <= have ? "own" : i === nx && ok ? "ready" : ""}">${s}</i>`).join("")}</span>` };
  if (SM.tab === "weapons") return Object.keys(TYPE_N).map(t => `<h4>${TYPE_N[t]}</h4>` + Object.values(GEAR.weapons).filter(w => w.type === t).sort((a, b) => a.tier - b.tier)
    .map(w => { const b = Object.values(CRAFT.BOSS).find(b => b.w.includes(w.id)), par = CRAFT.parentOf(w.id); return srow(w.id, (w.tier ? (b ? SET_BOSS[b.set] : "Guardian parts") : "Plaza steel · ore and gold") + (par ? " · from " + econ.nameOf(par) : ""), nodes(w.id)) }).join("")).join("");
  return Object.values(GEAR.sets).sort((a, b) => a.tier - b.tier).map(s => `<h4>${s.n} set <small class="dim">· ${SET_BOSS[s.id] || "starting gear"}</small></h4><p class="dim bonus">2 pieces: ${s.bonus[2].d}<br>3 pieces: ${s.bonus[3].d}</p>`
    + GEAR.SLOTS.map(sl => { const id = s.id + "-" + sl, a = GEAR.armor[id]; return srow(id, `${SLOT_N[sl]} · defence ${a.def} · HP +${a.hp}`, nodes(id)) }).join("")).join("");
}
function cmp(n, a, b) {
  const f = v => Number.isInteger(v) ? v : (+v).toFixed(2), d = b - a;
  return `<div class="row"><span>${n}</span><b>${f(a)}${Math.abs(d) > 1e-6 ? ` → ${f(b)} <span class="${d > 0 ? "ok" : "no"}">${d > 0 ? "▲" : "▼"}</span>` : ""}</b></div>`;
}
function smithDetail(id) {
  if (!id) return `<p class="dim">Nothing yet: kill guardians for parts and foes for ore.</p>`;
  const w = GEAR.weapons[id], a = GEAR.armor[id], slot = econ.slotOf(id), have = econ.lvl(id), nx = econ.next(id), c = nx == null ? null : econ.check(id, nx);
  const lv = nx == null ? have : nx, cur = gstats(), cand = gstats(w ? { weapon: id, level: lv } : { [slot]: id });
  let h = `<div class="dhead">${ICO(id, 48)}<div><b>${econ.nameOf(id)}${w ? lvTag(lv) : ""}</b><br><small class="dim">${w ? TYPE_N[w.type] + (w.element ? " · " + w.element : "") : SLOT_N[slot] + " · " + GEAR.sets[a.set].n + " set"}${have >= 0 ? " · owned" + (w ? lvTag(have) || " (base)" : "") : ""}</small></div></div>`;
  if (w) h += `<div class="path">${["Forge", "+1", "+2"].map((s, i) => `<span class="${i <= have ? "own" : i === nx ? (c.ok ? "ready" : "next") : ""}">${s}</span>`).join("<i>›</i>")}</div>`;
  h += `<h4>Compared with what you wear</h4>` + (w ? [["Damage", "dmg"], ["Attack speed", "spd"], ["Reach", "reach"]] : [["Defence", "def"], ["Max HP", "hp"]]).map(([n, k]) => cmp(n, cur[k], cand[k])).join("");
  if (w && cand.type !== cur.type) h += `<p class="dim">Moveset: ${TYPE_N[cur.type]} → <b>${TYPE_N[cand.type]}</b></p>`;
  if (w) h += skillHtml(w);
  if (a) { const key = b => b.set + b.pieces, cb = cur.bonuses.map(key), nb = cand.bonuses.map(key);
    h += cand.bonuses.filter(b => !cb.includes(key(b))).map(b => `<p class="ok">+ ${GEAR.sets[b.set].n} ${b.pieces}-piece: ${b.d}</p>`).join("") + cur.bonuses.filter(b => !nb.includes(key(b))).map(b => `<p class="no">− ${GEAR.sets[b.set].n} ${b.pieces}-piece: ${b.d}</p>`).join("") }
  if (c) h += `<h4>${stepN(nx)}</h4>` + c.rows.map(r => `<div class="mrow" data-mat="${r.id}">${ICO(r.seen ? r.id : "?", 24)}<span>${r.seen ? `<b style="color:${CRAFT.RAR[CRAFT.mats[r.id].r].col}">${CRAFT.mats[r.id].n}</b>` : "<b>?</b>"}<br><small class="dim">${r.seen ? CRAFT.source(r.id) : "Not found yet · " + CRAFT.mats[r.id].from}</small></span><b class="${r.have >= r.n ? "ok" : "no"}">${r.have}/${r.n}</b></div>`).join("")
    + (c.parent ? `<div class="mrow">${ICO(c.parent, 24)}<span>Grows from <b>${econ.nameOf(c.parent)} +2</b><br><small class="dim">You keep it</small></span><b class="${c.parentOk ? "ok" : "no"}">${c.parentOk ? "✔" : "✘"}</b></div>` : "")
    + `<div class="mrow"><span class="gico">🪙</span><span>Gold fee</span><b class="${me.gold >= c.gold ? "ok" : "no"}">${me.gold}/${c.gold}</b></div>`;
  else h += `<p class="dim">${w ? "Fully upgraded." : "You own this piece."}</p>`;
  h += `<div class="dbtn">${c ? `<button class="btn" id="sCraft" ${c.ok ? "" : "disabled"}>${nx ? "Upgrade to +" + nx : "Forge"} · 🪙 ${c.gold}</button>` : ""}${have >= 0 ? me.eq[slot] === id ? `<small class="ok">Equipped</small>` : `<button class="btn ghost" id="sEquip">Equip</button>` : ""}</div>`;
  return h;
}
function iconTo(c, ic) {
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; const order = SPR._items, im = IMG.items, i = order ? order.indexOf(ic === "hp" ? "hp-potion" : ic === "mp" ? "mp-potion" : ic) : -1;
  if (im && i >= 0) g.drawImage(im, i * 16, 0, 16, 16, 0, 0, c.width, c.height); else { g.fillStyle = "#ffd86b"; g.fillRect(8, 8, 16, 16) }
}
function closeShop() { paused = false; $("#shop").hidden = true; snd("ui-close") }
// Loot popup after a boss (econ.bossLoot) or a quest: what you got, rare chance next time, what Borin can now make.
UI.loot = o => {
  const e = $("#loot"); if (!e) return;
  e.innerHTML = `<h3>${o.title}</h3>` + o.items.map(i => { const m = CRAFT.mats[i.id]; return `<div class="mrow${i.rare ? " rare" : ""}">${ICO(i.id, 24)}<span><b style="color:${CRAFT.RAR[m.r].col}">${m.n}</b>${i.fresh ? ` <small class="ok">NEW</small>` : ""}</span><b>×${i.n}</b></div>` }).join("")
    + (o.gold ? `<div class="mrow"><span class="gico">🪙</span><span>Gold</span><b>+${o.gold}</b></div>` : "")
    + (o.items.some(i => i.rare) ? `<p class="rare">Rare part!</p>` : o.nextRare != null ? `<small class="dim">Rare part chance next time: ${Math.round(o.nextRare * 100)}%</small>` : "")
    + (o.unlocked && o.unlocked.length ? `<p class="ok">Borin can now make: ${o.unlocked.join(", ")}</p>` : "");
  e.hidden = false; e.classList.remove("in"); void e.offsetWidth; e.classList.add("in"); paintIcons(e);
  clearTimeout(UI._lt); UI._lt = setTimeout(() => e.hidden = true, 8000);
};
// NPC lines for the gear economy (the NPC list itself is in js/foes.js).
{ const L = { blacksmith: ["Bring me parts from the guardians and I'll forge you something worth swinging.", "Every weapon has two upgrades in it. Ore from the lands, parts from the guardians."], mystic: ["Too many of one part and too few of another? I can turn one into the other… for a fee."], quest: ["Work for the realm and I'll pay you in gold and ore."], merchant: ["Potions brewed fresh every dawn!", "Drink one in battle with 1, 2 or 3 (on a phone: the HP, MP and EL buttons)."] };
  for (const n of NPCS) if (L[n.id]) n.lines = L[n.id] }
// Quest Master Bram's ore on top of the quest gold (js/foes.js finishQuest pays the gold).
if (typeof finishQuest === "function") { const fq = finishQuest; finishQuest = function () { const q = me.quest; fq.apply(this, arguments); econ.questDone(q) } }
// F near a waystone (js/extras.js): nearestThing (js/foes.js) also returns the closest one.
if (typeof nearestThing === "function") { const nt = nearestThing; nearestThing = function () { let best = nt.apply(this, arguments), bd = best ? dist(P.x, P.y, best.o.x, best.o.y) : 80; const l = STORY.near(); if (l && l.d < bd) { bd = l.d; best = l } for (const w of WAYS) { const d = dist(P.x, P.y, w.x, w.y); if (d < bd) { bd = d; best = { k: "way", o: w } } } return best } }
function interact() {
  const n = nearestThing(); if (!n) return;
  if (STORY.interact(n)) return; // named NPCs, quests and lore tablets (js/story.js)
  if (n.k === "way") return openTravel(n.o);
  if (n.k === "chest") return openChest(n.o);
  if (n.k === "sign") return UI.banner(n.o.n, "#ffe27a", n.o.d);
  if (n.o.shop) return openShop(n.o);
  if (n.o.quest) { const q = me.quest || newQuest(); snd("ui-click"); return UI.banner(`Defeat ${q.need} ${EDEF[q.type].n}${q.need > 1 ? "s" : ""}`, "#8affd0", `${REGION[q.reg].n} · ${q.got}/${q.need} · reward ${q.gold} gold + ${2 + Math.floor(q.need / 4)} ${CRAFT.mats[CRAFT.ORE[q.reg]] ? CRAFT.mats[CRAFT.ORE[q.reg]].n : "ore"}`) }
  const i = (n.o.li = ((n.o.li ?? -1) + 1) % n.o.lines.length); UI.toast(n.o.n + ": " + n.o.lines[i]); snd("ui-click");
}

/* ---------- Hunter's Journal (pause menu) and world boss status ---------- */
// World boss status, read from js/bosses.js (bossDown, RESPAWN) and js/net.js (NET.down, NET.hunters): alive, in a fight
// (with the number of hunters) or down until it returns.
function bossStatus(b) {
  const L = b.lead || b, k = L.id, on = window.NET && NET.on;
  if (typeof bossDown === "function" && bossDown(L)) { const at = on ? NET.down[k] || 0 : ((me.bossT || {})[k] || 0) + (typeof RESPAWN === "number" ? RESPAWN : 180000); return { s: "down", ms: Math.max(0, at - Date.now()) } }
  const here = (L.team || [L]).some(x => x.state === "fight" || x.state === "intro"), n = on ? NET.hunters[k] || 0 : 0;
  return here || n > 0 ? { s: "fight", n: Math.max(n, here ? 1 : 0) } : { s: "alive" };
}
const mmss = ms => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0") };
const statusText = st => st.s === "down" ? "Returns in " + mmss(st.ms) : st.s === "fight" ? `In a fight · ${st.n} hunter${st.n > 1 ? "s" : ""}` : "Awake";
const statusCol = st => st.s === "down" ? "#a89ab8" : st.s === "fight" ? "#ffe27a" : "#ff7a8a";
const leads = () => BOSSES.filter(b => !b.sidekick && (b.lead || b) === b);
// Signature moves, one line each (from the boss notes in js/bosses.js and js/newbosses.js).
const JTIP = {
  golem: "Rock Armour: half damage until you parry it (or bat an ember back), then 3 s of double damage. Enraged, the armour melts but every fist sends a shockwave.",
  forge: "Forges Weapons: hammer, then spear, then greatsword. Hit its anvil 3 times while it forges and it fights barehanded.",
  dragon: "Leap and Grab: its shadow follows you, then stops 0.6 s before it lands. Dash out when the shadow stops; caught, mash to escape.",
  boar: "Boar Pack: three boars, two attacking at most. A boar under a third of its HP only charges, and the others stampede with it.",
  stag: "Thunder Marks: hooves and antlers mark the floor. When it bellows, lightning strikes every mark: stand where none is.",
  mushroom: "Shroomling Stream: small mushrooms keep popping out to nip you. Thin them out, but keep the pressure on the King.",
  scarab: "Royal Duo: the Queen marks you for the King's runs, and nothing hurts the King while she lives. Kill the Queen first.",
  sandworm: "Quicksand Trap: a sand swirl shows each pit 1 s early. Stuck, dash in the last moment before it bursts up. Two hits kill.",
  pharaoh: "Living Coffins: a coffin shakes before it slams, so dodge on the shake. Hide behind a coffin from his sun beam.",
  yeti: "Shifting Arena: ice pillars, then cracked freezing water, then closing snow walls on a slippery floor.",
  wraith: "Always Teleporting: a frost puff marks where it blinks 0.3 s early. Enraged, it splits into a twin with its HP.",
  keys: "Key Swarm: each little key shows its lane, darts, then sits dazed. Parry a darting key to send it back into the master key."
};
// Boss portrait: its idle frame, black if never met.
function bossPortrait(c, id, met) {
  const A = typeof BATL !== "undefined" && BATL[id], f = A && typeof bFrame === "function" && bFrame(id, "idle", 0), g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height);
  if (!f) { g.fillStyle = "#3a2c5a"; g.font = `bold ${c.width * .6}px "Pixelify Sans",monospace`; g.textAlign = "center"; g.fillText(met ? "☠" : "?", c.width / 2, c.height * .72); return }
  const k = Math.min(c.width / f[2], c.height / f[3]), w = f[2] * k, h = f[3] * k; g.imageSmoothingEnabled = false;
  g.drawImage(A.im, f[0], f[1], f[2], f[3], (c.width - w) / 2, c.height - h, w, h);
  if (!met) { g.globalCompositeOperation = "source-in"; g.fillStyle = "#0f0a1e"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "source-over" }
}
const bossMet = b => { const j = (me.jour || {})[b.id] || {}; return !!(j.met || j.k || me.bosses[b.id]) }; // the Journal and the Hero tab hide guardians you have not met
function journalTab(m) {
  econ.init();
  m.innerHTML = `<p class="dim">Every guardian you have faced. Parts show as "?" until you find one.</p>` + leads().map(b => {
    const id = b.id, j = me.jour[id] || {}, met = bossMet(b), st = bossStatus(b), reg = REGION[regAt(b.hx, b.hy)], dr = econ.drops(id);
    const name = b.tn || (b.base ? b.base.n : b.n), pity = CRAFT.BOSS[id] ? dr.find(d => d.rare) : null;
    return `<div class="jent"><canvas width="72" height="72" data-boss="${id}" data-met="${met ? 1 : ""}"></canvas><div class="jbody">`
      + `<div class="shead"><b>${met ? name : "???"}</b><small style="color:${statusCol(st)}" data-st="${id}">${statusText(st)}</small></div>`
      + `<small class="dim">${met ? b.sub0 || b.sub : "Not met yet"} · ${reg ? reg.n : ""} · danger ${"★".repeat(b.tier)}${"☆".repeat(5 - b.tier)}</small>`
      + `<div class="jstats"><span>Kills <b>${j.k || 0}</b></span><span>Best time <b>${j.best ? mmss(j.best * 1000) : "—"}</b></span>${pity ? `<span>Rare chance <b>${Math.round(pity.p * 100)}%</b></span>` : ""}</div>`
      + `<div class="jdrops">${dr.map(d => `<span class="jdrop" data-mat="${d.id}">${ICO(econ.seen(d.id) ? d.id : "?", 24)}<small>${econ.seen(d.id) ? CRAFT.mats[d.id].n : "?"} ×${d.n}<br><b>${Math.round(d.p * 100)}%</b></small></span>`).join("")}</div>`
      + (met ? `<p class="jtip">${JTIP[id] || ""}</p>` : "") + `</div></div>`;
  }).join("");
  paintIcons(m); m.querySelectorAll("canvas[data-boss]").forEach(c => bossPortrait(c, c.dataset.boss, !!c.dataset.met));
  clearInterval(UI._jt); UI._jt = setInterval(() => { if ($("#menu").hidden || !m.querySelector("[data-st]")) return clearInterval(UI._jt); m.querySelectorAll("[data-st]").forEach(e => { const b = BOSSES.find(x => x.id === e.dataset.st), st = bossStatus(b); e.textContent = statusText(st); e.style.color = statusCol(st) }) }, 1000);
}
// Fight tracking for the journal: met, and the start of the clock for the best time.
function journalTick() {
  const b = activeBoss, L = b && (b.lead || b);
  if (L && b.state === "fight" && !P.dead) { if (UI.fightK !== L.id) { UI.fightK = L.id; econ.fightStarted(L.id); if (!me.ringTip) { me.ringTip = 1; UI.toast(`Boss rings: ${TOUCH.on ? "tap Dash" : "dash (Shift)"} through them. Red zones stay dangerous a moment after they flash: dash OUT of them, not in place. Jumping only clears low shockwave rings.`, 7000) } } } // first boss fight: one-time tip
  else if (!b || P.dead) { if (UI.fightK) econ.fightOver(); UI.fightK = null }
}

/* ---------- Material tooltips: hover (mouse) or long-press (touch) any material ---------- */
{
  const tip = document.createElement("div"); tip.id = "tip"; tip.hidden = true; document.body.appendChild(tip);
  const matOf = el => { const e = el && el.closest && el.closest("[data-mat],canvas[data-ic]"); if (!e) return null; const id = e.dataset.mat || e.dataset.ic; return CRAFT.mats[id] ? id : null };
  const show = (id, x, y) => {
    const m = CRAFT.mats[id], seen = econ.seen(id), used = econ.usedIn(id);
    tip.innerHTML = `<b style="color:${CRAFT.RAR[m.r].col}">${seen ? m.n : "?"}</b> <small class="dim">${CRAFT.RAR[m.r].n}</small>` + (seen ? `<br><small>${m.d}</small>` : "")
      + `<br><small><span class="dim">Drops from:</span> ${CRAFT.source(id)}</small>` + (used.length ? `<br><small><span class="dim">Used in:</span> ${used.slice(0, 8).join(", ")}${used.length > 8 ? "…" : ""}</small>` : "")
      + (seen ? `<br><small class="dim">You have ${econ.count(id)}</small>` : "");
    tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 14)) + "px"; tip.style.top = Math.max(6, Math.min(innerHeight - h - 6, y + 14)) + "px";
  };
  // canvas[data-ic] for a material always carries its real id (unseen ones draw "?"), so the tooltip still names where it drops.
  addEventListener("pointerover", e => { if (e.pointerType !== "mouse") return; const id = matOf(e.target); if (id) show(id, e.clientX, e.clientY); else tip.hidden = true });
  addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !tip.hidden && matOf(e.target)) show(matOf(e.target), e.clientX, e.clientY) });
  let lp = null;
  addEventListener("pointerdown", e => { clearTimeout(lp); if (e.pointerType === "mouse") return; tip.hidden = true; const id = matOf(e.target); if (id) lp = setTimeout(() => show(id, e.clientX, e.clientY), 450) });
  ["pointerup", "pointercancel"].forEach(k => addEventListener(k, e => { clearTimeout(lp); if (e.pointerType !== "mouse") setTimeout(() => tip.hidden = true, 1800) }));
}

/* ---------- Touch controls ---------- */
{
  const stick = $("#stick"), knob = $("#knob"); let sid = null, ox = 0, oy = 0;
  stick.addEventListener("pointerdown", e => { sid = e.pointerId; ox = e.clientX; oy = e.clientY; stick.setPointerCapture(sid); unlockAudio() });
  stick.addEventListener("pointermove", e => { if (e.pointerId !== sid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l } knob.style.transform = `translate(${dx}px,${dy}px)`; TOUCH.mx = dx / m; TOUCH.my = dy / m; if (l > 10) P.aim = Math.atan2(dy, dx) });
  const end = () => { sid = null; knob.style.transform = ""; TOUCH.mx = TOUCH.my = 0 };
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  // Pointer capture keeps a held button (charging Attack) from letting go when the finger drifts off it.
  document.querySelectorAll("#touch [data-a]").forEach(b => { const a = b.dataset.a; b.addEventListener("pointerdown", e => { e.preventDefault(); THELD[a] = 1; TPRESS[a] = 1; if (a === "attack") MOUSE.lp = 1; try { b.setPointerCapture(e.pointerId) } catch (x) { } }); ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, () => THELD[a] = 0)) });
  $("#tMenu").onclick = () => openMenu();
}

/* ---------- Ambient world particles ---------- */
function ambient(dt, vx, vy, vw, vh) {
  const r = regAt(P.x, P.y), n = dt * 30;
  for (let i = 0; i < n; i++) {
    const x = vx + Math.random() * vw, y = vy + Math.random() * vh;
    if (r === "s" && Math.random() < .7) part({ x, y: vy - 10, vx: rand(-20, 10), vy: rand(40, 80), life: rand(4, 7), size: pick([2, 4]), col: "#ffffff", drag: 0 });
    if (r === "v" && Math.random() < .25) part({ x, y: vy + vh, vx: rand(-10, 10), vy: -rand(30, 70), life: rand(3, 6), size: 2, col: pick(["#ffb070", "#ff8a4a"]), add: 1 });
    if (r === "v" && Math.random() < .15) part({ x, y, vx: rand(5, 15), vy: rand(10, 20), life: rand(3, 5), size: 2, col: "#8a7a86" });
    if (r === "g" && Math.random() < .12) part({ x, y, vx: rand(10, 30), vy: rand(-5, 15), life: rand(2, 4), size: 4, col: pick(["#d8f0a0", "#f0b8c8", "#ffffff"]) });
    if (r === "g" && Math.random() < .05) part({ x, y, vx: rand(-10, 10), vy: rand(-10, 10), life: rand(1.5, 3), size: 2, col: "#fff6a0", add: 1 });
    if (r === "d" && Math.random() < .2) part({ x: vx - 10, y, vx: rand(60, 120), vy: rand(-5, 5), life: rand(3, 6), size: 2, col: "#f1d3a0" });
    if (r === "h" && Math.random() < .05) part({ x, y, vx: rand(-5, 5), vy: -rand(5, 15), life: rand(2, 4), size: 2, col: "#ffe9c0", add: 1 });
  }
  // Steam, bubbles and embers from lava near the camera.
  if (Math.random() < dt * 14) for (let k = 0; k < 8; k++) { const [tx, ty] = pick(LAVA_EDGE), x = tx * 32 + rand(0, 32), y = ty * 32 + rand(0, 32); if (x < vx || x > vx + vw || y < vy || y > vy + vh) continue; if (Math.random() < .5) smoke(x, y, "#e8d8e0", .2); else { ring(x, y, 2, 12, "#ffd27a", .5, 3); part({ x, y, vx: rand(-20, 20), vy: -rand(60, 120), life: .8, size: 4, col: "#ffb347", g: 120, add: 1 }) } break }
  if (Math.random() < dt * 6) for (let k = 0; k < 8; k++) { const [tx, ty] = pick(WATER_EDGE), x = tx * 32 + rand(0, 32), y = ty * 32 + rand(0, 32); if (x < vx || x > vx + vw || y < vy || y > vy + vh) continue; ring(x, y, 2, 18, "rgba(230,248,255,.8)", 1, 2); break }
}

/* ---------- HUD (drawn on the canvas in screen pixels) ---------- */
let MINI = null;
function buildMini() { if (MINI || typeof MAPT === "undefined" || MAPT.some(im => !im.complete)) return; MINI = document.createElement("canvas"); MINI.width = MINI.height = 512; const g = MINI.getContext("2d"); g.imageSmoothingEnabled = true; MAPT.forEach((im, i) => g.drawImage(im, (i % 8) * 64, (i / 8 | 0) * 64, 64, 64)) }
function rr(x, y, w, h, r, fill, stroke, lw) { cx.beginPath(); cx.roundRect(x, y, w, h, r); if (fill) { cx.fillStyle = fill; cx.fill() } if (stroke) { cx.lineWidth = lw || 3; cx.strokeStyle = stroke; cx.stroke() } }
function txt(s, x, y, size, col, al, stroke) { cx.font = `bold ${size}px "Pixelify Sans",monospace`; cx.textAlign = al || "left"; if (stroke !== false) { cx.lineWidth = Math.max(3, size / 5); cx.strokeStyle = "#1a1230"; cx.strokeText(s, x, y) } cx.fillStyle = col; cx.fillText(s, x, y) }
function bar(x, y, w, h, k, col, ghost) { rr(x, y, w, h, 4, "#1a1230cc", "#1a1230", 2); if (ghost !== undefined && ghost > k) { cx.fillStyle = "#fff6"; cx.fillRect(x + 2, y + 2, (w - 4) * ghost, h - 4) } cx.fillStyle = col; cx.fillRect(x + 2, y + 2, (w - 4) * clamp(k, 0, 1), h - 4); cx.fillStyle = "#ffffff30"; cx.fillRect(x + 2, y + 2, (w - 4) * clamp(k, 0, 1), (h - 4) / 3) }
function drawHUD(dt) {
  const W = cv.width, H = cv.height, s = clamp(Math.min(W, H) / 720, .7, 1.4), st = stats(), c = CLS[me.ci];
  cx.setTransform(1, 0, 0, 1, 0, 0);
  // Low health vignette
  if (me.hp / st.mhp < .3 && !P.dead) { const g = cx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .8); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(200,30,60,${.25 + .15 * Math.sin(T * 6)})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H) }
  cx.save(); cx.scale(s, s);
  // Player panel
  const px = 14, py = 14; rr(px, py, 300, 96, 12, "#241a3dd9", "#0f0a1e", 3);
  { const ac = (GEAR.weapons[me.eq && me.eq.weapon] || {}).accent || c.ac; rr(px + 10, py + 10, 56, 56, 10, ac + "55", ac, 3); if (HERO.im) drawHero(cx, px + 38, py + 62, 2, { a: "idle-down", i: heroLoop("idle-down"), wpn: 1 }, me.eq ? me.eq.weapon : CLS[me.ci].w, ac, { eq: gear.eq() }) } // the hero in its gear
  txt(me.name, px + 78, py + 26, 16, "#ffffff"); { const w = GEAR.weapons[me.eq && me.eq.weapon]; txt(w ? w.n + lvTag(econ.lvl(w.id)) : c.n, px + 290, py + 26, 12, w ? w.accent : c.ac, "right") } // the weapon in hand
  hpGhost.v = Math.max(me.hp / st.mhp, hpGhost.v - dt * .5);
  bar(px + 76, py + 32, 214, 16, me.hp / st.mhp, "#e0566b", hpGhost.v); txt(Math.ceil(Math.max(0, me.hp)) + "/" + st.mhp, px + 183, py + 45, 12, "#fff", "center");
  bar(px + 76, py + 50, 214, 10, me.mp / st.mmp, "#5a8ae0");
  if (STA.on && P.staMax) { UI.staG = Math.max(P.sta / P.staMax, (UI.staG || 0) - dt * .6); bar(px + 76, py + 62, 214, 9, Math.max(0, P.sta) / P.staMax, P.staOut ? (Math.sin(T * 16) > 0 ? "#e0566b" : "#8a6a3a") : "#7ac86a", UI.staG) } // stamina (js/game.js): red when winded
  { const full = me.lv >= RPG.CAP, k = full ? 1 : me.xp / RPG.need(me.lv); rr(px + 76, py + 73, 214, 6, 3, "#1a1230cc"); cx.fillStyle = "#c8a0ff"; cx.fillRect(px + 77, py + 74, 212 * clamp(k, 0, 1), 4) // XP toward the next level
    rr(px + 8, py + 58, 36, 18, 6, "#1a1230", "#c8a0ff", 2); txt("Lv" + me.lv, px + 26, py + 72, 12, "#c8a0ff", "center") }
  txt("🪙 " + me.gold, px + 78, py + 92, 14, "#ffe27a");
  if (me.pts || me.skp) { const a = .6 + .4 * Math.sin(T * 5); cx.globalAlpha = a; txt(`✦ ${me.pts ? me.pts + " stat" : ""}${me.pts && me.skp ? " · " : ""}${me.skp ? me.skp + " skill" : ""} (${TOUCH.on ? "☰" : "Esc"})`, px + 160, py + 92, 12, "#c8a0ff"); cx.globalAlpha = 1 }
  if (me.quest && EDEF[me.quest.type]) { const q = me.quest; rr(px, py + 112, 300, 30, 8, "#241a3dd9", "#0f0a1e", 2); txt(`Bounty: ${EDEF[q.type].n} ${q.got}/${q.need}`, px + 12, py + 132, 13, "#ffe27a") }
  STORY.hud(s, W, H, py + (me.quest ? 148 : 112)); // objective tracker and guide arrow (js/story.js)
  if (UI.saved > 0) { UI.saved -= dt; txt("✦ saved", px + 290, py + 92, 12, "#8affd0", "right") }
  // Ability bar. Dash: one pip per chained dash left (3, or 4 with the Keybearer set); the sweep is the cooldown after a chain.
  const dmax = (typeof DASH !== "undefined" ? DASH.max : 3) + (st.g && st.g.mod ? st.g.mod.dashes || 0 : 0);
  const slots = [
    ["LMB", "⚔", c.w === "bow" || c.w === "staff" ? "Shoot" : "Attack", P.atkCd > 0 ? P.atkCd / (UI.atkMax = Math.max(UI.atkMax || 0, P.atkCd)) : (UI.atkMax = 0)], ["RMB", "◈", "Parry", P.parryCd / .42], ["Shift", "»", "Dash", P.charges < dmax ? 1 - P.chargeT / st.dashT : 0, P.charges],
    ["Space", "⤒", "Jump", 0], ["E", "✦", gear.skill().n, P.skillCd / gear.skill().cd, me.mp < gear.skill().mp], ["R", "🔥", "Fireball", P.fireCd / .45, me.mp < 12], ["Q", "★", gear.ult().n, 1 - me.ult / 100, 0, me.ult >= 100],
    ["1", "hp", "×" + me.items.hp], ["2", "mp", "×" + me.items.mp], ["3", "elixir", "×" + me.items.elixir],
    ...RPG.slots().filter(q => q.open).map(q => [q.key, q.id ? "sp:" + q.id : "·", q.n, q.cd, !!q.id && me.mp < q.mp]) // mana spells (js/rpg.js)
  ];
  const bw = 58, gap = 6, tw = slots.length * (bw + gap) - gap, bx = (W / s - tw) / 2, by = H / s - bw - 18;
  if (!TOUCH.on) slots.forEach((sl, i) => {
    const x = bx + i * (bw + gap), ready = sl[6]; rr(x, by, bw, bw, 10, ready ? `rgba(255,226,122,${.35 + .2 * Math.sin(T * 6)})` : "#241a3dd9", ready ? "#ffe27a" : "#0f0a1e", 3);
    if (["hp", "mp", "elixir"].includes(sl[1])) { cx.save(); drawItemIcon(sl[1], x + 13, by + 8, 32); cx.restore() } else if (String(sl[1]).startsWith("sp:")) { if (!FX.skIcon(cx, sl[1].slice(3), x + 13, by + 13, 32)) txt("✧", x + bw / 2, by + 36, 26, "#ffffff", "center") } else txt(sl[1], x + bw / 2, by + 36, 26, i === 6 ? "#ffe27a" : "#ffffff", "center");
    const cd = clamp(sl[3] || 0, 0, 1); if (cd > 0 && !["hp", "mp", "elixir"].includes(sl[1])) { cx.fillStyle = "#0f0a1eaa"; cx.beginPath(); cx.moveTo(x + bw / 2, by + bw / 2); cx.arc(x + bw / 2, by + bw / 2, bw * .7, -Math.PI / 2, -Math.PI / 2 + cd * 6.283); cx.save(); cx.clip(); cx.fillRect(x + 3, by + 3, bw - 6, bw - 6); cx.restore() }
    if (sl[4] === true) { cx.fillStyle = "#3a5ab855"; cx.fillRect(x + 3, by + 3, bw - 6, bw - 6) }
    if (sl[4] !== undefined && typeof sl[4] === "number") for (let k = 0; k < dmax; k++) { cx.fillStyle = k < sl[4] ? "#8affd0" : "#0f0a1e"; cx.fillRect(x + 7 + k * 11, by + bw - 10, 8, 5) }
    rr(x - 4, by - 10, Math.max(22, sl[0].length * 8 + 10), 18, 5, "#ffe9c4", "#1a1230", 2); txt(sl[0], x - 4 + Math.max(22, sl[0].length * 8 + 10) / 2, by + 3, 11, "#1a1230", "center", false);
    if (["hp", "mp", "elixir"].includes(sl[1])) txt(sl[2], x + bw - 6, by + bw - 6, 13, "#fff", "right");
    if (i === 6) { const k = me.ult / 100; cx.strokeStyle = "#ffe27a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(x + bw / 2, by + bw / 2, bw / 2 - 5, -Math.PI / 2, -Math.PI / 2 + k * 6.283); cx.stroke() }
  });
  // Boss bar
  const b = activeBoss;
  if (b && (b.state === "fight" || b.state === "intro")) { const w = Math.min(620, W / s - 40), x = (W / s - w) / 2, y = (TOUCH.on ? 300 : by - 78) - (b.mates.filter(m => m.state === "fight").length * 28 + (b.mates.some(m => m.state === "fight") ? 8 : 0)); txt(b.n, W / s / 2, y + 2, 22, b.col2, "center"); txt(b.sub + " · " + "★".repeat(b.tier) + "☆".repeat(5 - b.tier), W / s / 2, y + 20, 12, "#e8dcff", "center"); bar(x, y + 28, w, 20, b.hp / b.mhp, b.enraged ? (Math.sin(T * 14) > 0 ? "#ff3a2a" : "#ff8a4a") : "#e0566b", b.ghost = Math.max(b.hp / b.mhp, (b.ghost ?? 1) - dt * .3));
    cx.strokeStyle = b.enraged ? "#ffd27a" : "#ff5a4a"; cx.lineWidth = 2; cx.strokeRect(x + 1, y + 29, w / 3 - 1, 18); cx.fillStyle = "#1a1230"; cx.fillRect(x + w / 3 - 1, y + 28, 3, 20); // enrage zone: the last third of HP
    txt(b.enraged ? "ENRAGED" : "ENRAGE", x + w / 6, y + 43, 11, b.enraged ? "#ffe27a" : "#ffb0a0", "center");
    b.mates.filter(m => m.state === "fight").forEach((m, i) => { const w2 = w * .6, x2 = (W / s - w2) / 2, y2 = y + 66 + i * 28; txt(m.n + (m.immune && m.immune({ peek: 1 }) ? "  (can't be hurt while the Queen lives)" : ""), W / s / 2, y2, 13, m.col2, "center"); bar(x2, y2 + 6, w2, 10, m.hp / m.mhp, m.enraged ? "#ff3a2a" : "#e0566b", m.hp / m.mhp) }) }
  // Minimap
  buildMini(); const mw = 168, mx = W / s - mw - 14, my = 14;
  rr(mx - 4, my - 4, mw + 8, mw + 30, 12, "#241a3dd9", "#0f0a1e", 3);
  if (MINI) { cx.save(); cx.beginPath(); cx.roundRect(mx, my, mw, mw, 8); cx.clip(); const MK = MW / 512, span = 2400, sx = clamp(P.x - span / 2, 0, MW - span) / MK, sy = clamp(P.y - span / 2, 0, MH - span) / MK; cx.drawImage(MINI, sx, sy, span / MK, span / MK, mx, my, mw, mw); const k = mw / span, ox = mx - sx * MK * k, oy = my - sy * MK * k;
    for (const bb of leads()) { const st = bossStatus(bb); if (st.s !== "fight" || Math.sin(T * 8) > -.3) txt("☠", ox + bb.hx * k, oy + bb.hy * k + 5, 14, statusCol(st), "center") } // world boss status: awake, fighting (blinks), down
    for (const w of WAYS) if (wayOn(w)) wayMark(ox + w.x * k, oy + w.y * k, 3.5, 1);
    for (const ch of CHESTS) if (!me.chests.includes(ch.id) && dist(ch.x, ch.y, P.x, P.y) < 1400) { cx.fillStyle = "#ffe27a"; cx.fillRect(ox + ch.x * k - 2, oy + ch.y * k - 2, 4, 4) }
    for (const e of FOES) if (!e.dead) { cx.fillStyle = "#ff6a7a"; cx.fillRect(ox + e.x * k - 1, oy + e.y * k - 1, 3, 3) }
    NET.dots(ox, oy, k, 2);
    { const g = STORY.goal(); if (g) { cx.fillStyle = g.col; cx.fillRect(ox + clamp(g.x * k, sx * MK * k, (sx * MK + span) * k - 4) - 3 + (0), oy + clamp(g.y * k, sy * MK * k, (sy * MK + span) * k - 4) - 3, 6, 6) } }
    cx.save(); cx.translate(ox + P.x * k, oy + P.y * k); cx.rotate(P.aim); cx.fillStyle = "#ffffff"; cx.beginPath(); cx.moveTo(7, 0); cx.lineTo(-5, -5); cx.lineTo(-3, 0); cx.lineTo(-5, 5); cx.fill(); cx.restore(); cx.restore() }
  txt(REGION[regAt(P.x, P.y)].n, mx + mw / 2, my + mw + 20, 12, "#ffe9c4", "center");
  if (NET.on) txt(NET.peers.size + 1 + " online", mx + mw / 2, my + mw + 36, 12, "#8affd0", "center");
  // Zone card, banners, prompts
  if (zoneCard) { zoneCard.t += dt; const a = clamp(Math.min(zoneCard.t * 2, (3.2 - zoneCard.t) * 2), 0, 1); cx.globalAlpha = a; txt(zoneCard.n, W / s / 2, H / s * .22, 40, "#ffe9c4", "center"); txt(zoneCard.sub + " · " + zoneCard.lv, W / s / 2, H / s * .22 + 28, 15, "#d8c8f0", "center"); cx.fillStyle = "#ffe9c4"; cx.fillRect(W / s / 2 - 120 * a, H / s * .22 + 38, 240 * a, 2); cx.globalAlpha = 1; if (zoneCard.t > 3.2) zoneCard = null }
  if (bannerQ) { bannerQ.k += dt; const a = clamp(Math.min(bannerQ.k * 3, (bannerQ.life - bannerQ.k) * 2), 0, 1), sc = 1 + Math.max(0, .3 - bannerQ.k) * 1.5; cx.globalAlpha = a; cx.save(); cx.translate(W / s / 2, H / s * .4); cx.scale(sc, sc); txt(bannerQ.t, 0, 0, bannerQ.boss ? 52 : 44, bannerQ.col, "center"); if (bannerQ.sub) txt(bannerQ.sub, 0, 30, 17, "#ffffff", "center"); cx.restore(); cx.globalAlpha = 1; if (bannerQ.k > bannerQ.life) bannerQ = null }
  const n = nearestThing();
  if (n && !paused && !STORY.busy()) { const [vx, vy] = camView(), sx = (n.o.x - vx) * Z / s, sy = (n.o.y - vy - 96) * Z / s, lab = n.k === "way" ? "Travel" : n.k === "chest" ? "Open" : n.k === "sign" || n.k === "lore" ? "Read" : n.o.shop ? ({ inn: "Rest", blacksmith: "Forge", mystic: "Trade", innkeeper: "Rest" }[n.o.id] || "Shop") : n.o.quest ? "Quest" : "Talk"; rr(sx - 46, sy - 16, 92, 24, 8, "#241a3dd9", "#ffe27a", 2); txt("F  " + lab, sx, sy + 2, 14, "#ffe27a", "center") }
  cx.restore();
  // Cinematic letterbox bars for the boss awakening, drawn over the HUD; the boss name banner sits between them.
  UI.lb = lerp(UI.lb || 0, CINE || STORY.cine() ? 1 : 0, 1 - Math.exp(-6 * dt));
  if (UI.lb > .01) { const bh = Math.round(H * .13 * UI.lb); cx.fillStyle = "#0f0a1e"; cx.fillRect(0, 0, W, bh); cx.fillRect(0, H - bh, W, bh) }
  if (FX.flash > 0) { cx.globalAlpha = Math.min(1, FX.flash); cx.fillStyle = FX.flashCol; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; FX.flash -= dt * 2.5 }
}

/* ---------- World map overlay (M) ---------- */
let mapOpen = false;
const wayMark = (x, y, r, on) => { cx.fillStyle = "#0f0a1e"; cx.beginPath(); cx.moveTo(x, y - r - 2); cx.lineTo(x + r + 2, y); cx.lineTo(x, y + r + 2); cx.lineTo(x - r - 2, y); cx.fill(); cx.fillStyle = on ? WAY_COL : "#4a3a6a"; cx.beginPath(); cx.moveTo(x, y - r); cx.lineTo(x + r, y); cx.lineTo(x, y + r); cx.lineTo(x - r, y); cx.fill() };
cv.addEventListener("pointerdown", () => { if (mode === "game" && mapOpen) { mapOpen = false; openTravel(null) } }); // a click or tap on the world map opens the waystone list
function drawBigMap() {
  const W = cv.width, H = cv.height, S = Math.min(W, H) * .86, x0 = (W - S) / 2, y0 = (H - S) / 2;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#0f0a1ecc"; cx.fillRect(0, 0, W, H); buildMini();
  rr(x0 - 8, y0 - 8, S + 16, S + 16, 14, "#241a3d", "#ffe9c4", 4); if (MINI) cx.drawImage(MINI, x0, y0, S, S);
  const k = S / MW; for (const b of BOSSES) { if (b.sidekick) continue; txt(me.bosses[b.id] ? "✔" : "☠", x0 + b.hx * k, y0 + b.hy * k + 8, 24, me.bosses[b.id] ? "#8affd0" : "#ff7a8a", "center"); txt(b.n, x0 + b.hx * k, y0 + b.hy * k + 24, 12, "#ffffff", "center"); if ((b.lead || b) === b) { const st = bossStatus(b); txt(statusText(st), x0 + b.hx * k, y0 + b.hy * k + 38, 11, statusCol(st), "center") } }
  for (const ch of CHESTS) if (!me.chests.includes(ch.id)) { cx.fillStyle = "#ffe27a"; cx.fillRect(x0 + ch.x * k - 3, y0 + ch.y * k - 3, 6, 6) }
  txt("Aurelia Plaza", x0 + SPAWN.x * k, y0 + (SPAWN.y + 200) * k, 14, "#ffe9c4", "center"); NET.dots(x0, y0, k, 4);
  for (const w of WAYS) wayMark(x0 + w.x * k, y0 + w.y * k, 6, wayOn(w)); // waystones: teal found, dark not yet
  if (me.grave) { const gx = x0 + me.grave.x * k, gy = y0 + me.grave.y * k; txt("✦", gx, gy + 7, 20, "#c8a0ff", "center"); txt("Remnant", gx, gy + 22, 12, "#c8a0ff", "center") }
  const gl = STORY.goal(true); if (gl) { const gx = x0 + gl.x * k, gy = y0 + gl.y * k, r = 9 + Math.sin(T * 5) * 3; cx.strokeStyle = gl.col || "#ffe27a"; cx.lineWidth = 3; cx.beginPath(); cx.arc(gx, gy, r, 0, 7); cx.stroke(); txt(gl.n, gx, gy - 16, 12, gl.col || "#ffe27a", "center") }
  cx.save(); cx.translate(x0 + P.x * k, y0 + P.y * k); cx.rotate(P.aim); cx.fillStyle = "#fff"; cx.strokeStyle = "#1a1230"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(12, 0); cx.lineTo(-8, -8); cx.lineTo(-4, 0); cx.lineTo(-8, 8); cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
  txt("M to close · F or click: travel · ◆ waystones · gold squares are chests · ☠ guardians (red awake, gold in a fight, grey returning) · ◯ quest goal · ✦ your Remnant", W / 2, y0 + S + 30, 14, "#ffe9c4", "center");
}

/* ---------- Title background: a slow pan across the living map ---------- */
function drawTitleBg() {
  const t = T * .02, px = 4096 + Math.cos(t) * 2200, py = 4096 + Math.sin(t * 1.3) * 2000, z = Math.max(1, Z);
  const vw = cv.width / z, vh = cv.height / z, vx = clamp(px - vw / 2, 0, MW - vw), vy = clamp(py - vh / 2, 0, MH - vh);
  cx.setTransform(z, 0, 0, z, -vx * z, -vy * z); cx.imageSmoothingEnabled = false;
  cx.fillStyle = "#241a3d"; cx.fillRect(vx, vy, vw, vh); drawMap(vx, vy, vw, vh); drawLiquids(vx, vy, vw, vh, T); drawFalls(T, vx, vy, vw, vh);
  ambientTitle(vx, vy, vw, vh); drawParts(false); drawParts(true);
  cx.setTransform(1, 0, 0, 1, 0, 0); const g = cx.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, "rgba(26,18,48,.75)"); g.addColorStop(.5, "rgba(26,18,48,.25)"); g.addColorStop(1, "rgba(26,18,48,.8)"); cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
  const ld = $("#loading"); if (ld) ld.textContent = LOAD.n < LOAD.total ? `Loading the realm… ${Math.round(LOAD.n / LOAD.total * 100)}%` : "";
  $("#bGo").classList.toggle("wait", !realmLoaded()); // Play waits for the map (or 20 s, then starts with whatever has loaded)
}
function ambientTitle(vx, vy, vw, vh) { if (Math.random() < .4) part({ x: vx + Math.random() * vw, y: vy + vh, vx: rand(-10, 10), vy: -rand(20, 50), life: rand(4, 8), size: 4, col: pick(["#ffe9c4", "#c58bff", "#8affd0"]), add: 1 }) }

/* ---------- Main loop ---------- */
function bufferOnly() { if (actTap("attack") || MOUSE.lp) P.buf.atk = .18; if (actTap("parry") || MOUSE.rp) P.buf.parry = .12; if (actTap("dash")) P.buf.dash = .14; if (actTap("jump")) P.buf.jump = .12 }
function frame(now) {
  requestAnimationFrame(frame); // queued first so one error never freezes the game
  try { frameBody(now) } catch (e) { console.error(e); endFrameInput() }
}
function frameBody(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; T += dt; // the first rAF time can be older than the load-time last, so never step backwards
  if (DEV && DEV.lab) { drawBossLab(); endFrameInput(); return } // ?bosslab: animation viewer instead of the game
  if (mode === "game") {
    if (STORY.busy()) { /* a dialogue or cutscene takes the keys (js/story.js) */ }
    else if (tapped("pause") || TPRESS.pause) { if (!$("#shop").hidden) closeShop(); else if (mapOpen) mapOpen = false; else if (!$("#menu").hidden) closeMenu(); else if ($("#death").hidden) openMenu(tapped("bag") ? "Bag" : "Hero") }
    else if (tapped("bag") && $("#shop").hidden) { if ($("#menu").hidden) openMenu("Bag"); else closeMenu() }
    if (tapped("map") && $("#menu").hidden && $("#shop").hidden) { mapOpen = !mapOpen; snd(mapOpen ? "ui-open" : "ui-close") }
    if (actTap("interact") && !paused) { if (mapOpen) { mapOpen = false; openTravel(null) } else interact() } // on the world map: the waystone list
    STORY.tick(dt);
    let gdt = dt; if (FX.slow > 0) { FX.slow -= dt; gdt *= FX.slowK } if (FX.stop > 0) { FX.stop -= dt; gdt = 0 }
    if (!OPT.shake) FX.trauma = 0;
    if (!paused && !mapOpen) {
      me.playT += dt;
      if (gdt > 0) { if (!CINE) { updPlayer(gdt); updFoes(gdt) } updBosses(gdt); updProj(gdt); updHaz(gdt); updLoot(gdt); updParts(gdt) } else bufferOnly();
      const r = regAt(P.x, P.y);
      if (r !== P.zone) { const was = P.zone; P.zone = r; zoneCard = Object.assign({ t: 0 }, REGION[r]); if (was) UI.music(); }
      if (activeBoss && activeBoss.state === "fight" && !UI.bossMusic) { UI.bossMusic = 1 } else if (!activeBoss && UI.bossMusic) { UI.bossMusic = 0 }
      hintTick(dt); journalTick(); RPG.tick(dt); saveT += dt; if (saveT > 20 && !activeBoss) { saveT = 0; UI.save() }
    } else if (NET.on && gdt > 0) { updFoes(gdt); updBosses(gdt); updProj(gdt); updHaz(gdt); updParts(gdt) } // online the world goes on behind menus; only your hero waits
    NET.update(dt);
    const lk = MOUSE.used && !TOUCH.on ? .18 : 0, [vx0, vy0] = camView();
    const sc = STORY.cam();
    if (CINE) camUpdate(dt * .45, CINE.b.x, CINE.b.y - CINE.b.h * .45, 0, 0); // slow pan to the waking boss
    else if (sc) camUpdate(dt * .6, sc.x, sc.y, 0, 0); // a story cutscene looks at its speaker
    else camUpdate(dt, P.x, P.y - 30, ((vx0 + MOUSE.x / Z) - P.x) * lk, ((vy0 + MOUSE.y / Z) - P.y) * lk);
    drawGame(dt);
    if (mapOpen) drawBigMap();
  } else {
    drawTitleBg(); updParts(dt);
  }
  endFrameInput();
}
function drawGame(dt) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#241a3d"; cx.fillRect(0, 0, cv.width, cv.height);
  FX.zoom *= Math.exp(-6 * dt); UI.cz = lerp(UI.cz || 0, CINE ? .18 : 0, 1 - Math.exp(-3 * dt)); const z = Z * (1 + FX.zoom + UI.cz), [vx, vy, vw, vh] = camView();
  cx.setTransform(z, 0, 0, z, cv.width / 2 - (vx + vw / 2) * z, cv.height / 2 - (vy + vh / 2) * z); cx.imageSmoothingEnabled = false;
  drawMap(vx, vy, vw, vh); drawLiquids(vx, vy, vw, vh, T); drawFalls(T, vx, vy, vw, vh);
  if (!paused) ambient(dt, vx, vy, vw, vh);
  drawHaz(); drawBFX(true); drawLoot();
  const list = worldDrawables().filter(o => o.y > vy - 40 && o.y < vy + vh + 300);
  for (const e of FOES) if (e.x > vx - 100 && e.x < vx + vw + 100 && e.y > vy - 100 && e.y < vy + vh + 150) list.push({ y: e.y, d: () => drawFoe(e) });
  for (const b of BOSSES) { list.push({ y: b.y, d: () => drawBoss(b) }); if (b.props) for (const o of b.props) if (!o.gone) list.push({ y: o.y, d: () => drawProp(b, o) }) } // props: Boar trees, Yeti ice pillars
  list.push({ y: P.y, d: drawPlayer }); NET.drawables(list, vx, vy, vw, vh); // other players (js/net.js)
  STORY.drawables(list); // lore tablets and your Remnant (js/story.js, js/rpg.js)
  list.sort((a, b) => a.y - b.y).forEach(o => o.d());
  bossOverlay(); // blizzard, held-hero prompts (js/bosses.js)
  drawProj(); drawBFX(false); if (OPT.nums) drawParts(false); else { PARTS = PARTS.filter(p => p.kind !== "txt"); drawParts(false) } drawParts(true);
  drawHUD(dt);
}
requestAnimationFrame(frame);
